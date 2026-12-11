#!/usr/bin/env python3
"""
ClauseVault Local RAG Ingestion, Chunking, Embedding & Retrieval Engine.

Capabilities:
  1. Parse PDF documents page-by-page (via pypdf standalone or page-JSON stdin).
  2. Token-aware sliding-window chunking with configurable overlap (default: 500 tokens).
  3. Local 512-dimensional dense vector embeddings (signed random-projection TF-IDF +
     subword n-grams + domain normalization, with optional sentence-transformers backend).
  4. Hybrid cosine-similarity + BM25 retrieval with page-level citation provenance.

Standalone CLI usage:
  python3 python/ingest.py --pdf policy.pdf --chunk-size 1000 --overlap 500 --out index.json
  python3 python/ingest.py --mode query --index index.json --question "How many days of parental leave?"

Server IPC usage (stdin JSON -> stdout JSON):
  python3 python/ingest.py --mode ingest-json
  python3 python/ingest.py --mode query-json
"""

from __future__ import annotations

import argparse
import hashlib
import json
import math
import re
import sys
from collections import Counter
from typing import Any, Dict, List, Optional, Tuple

EMBEDDING_DIM = 512

STOPWORDS = {
    "a", "an", "and", "are", "as", "at", "be", "by", "for", "from", "has", "have",
    "in", "is", "it", "its", "of", "on", "or", "that", "the", "their", "them",
    "there", "these", "this", "to", "was", "were", "will", "with", "would",
    "can", "could", "should", "may", "might", "must", "shall", "such", "any",
    "all", "each", "other", "than", "then", "into", "about", "what", "which",
    "who", "whom", "whose", "where", "when", "why", "how", "does", "do", "did",
    "been", "being", "had", "having", "not", "no", "nor", "but", "if", "so",
    "we", "our", "you", "your", "they", "he", "she", "his", "her", "us", "me",
    "my", "under", "upon", "within", "without", "between", "through", "during",
    "before", "after", "above", "below", "over", "out", "up", "down", "off",
}

# Enterprise HR / Legal / Compliance semantic normalizations for higher local recall
DOMAIN_SYNONYMS: Dict[str, str] = {
    "pto": "leave",
    "vacation": "leave",
    "holiday": "leave",
    "holidays": "leave",
    "sabbatical": "leave",
    "maternity": "parental",
    "paternity": "parental",
    "adoption": "parental",
    "bereavement": "leave",
    "sick": "medical",
    "illness": "medical",
    "indemnify": "indemnification",
    "indemnity": "indemnification",
    "indemnities": "indemnification",
    "liability": "liability",
    "liabilities": "liability",
    "cap": "limit",
    "caps": "limit",
    "maximum": "limit",
    "cancel": "termination",
    "cancellation": "termination",
    "terminate": "termination",
    "terminating": "termination",
    "notice": "notice",
    "renewal": "renew",
    "renewals": "renew",
    "auto-renew": "renew",
    "autorenew": "renew",
    "breach": "incident",
    "breaches": "incident",
    "compromise": "incident",
    "leak": "incident",
    "encrypt": "encryption",
    "encrypted": "encryption",
    "encrypting": "encryption",
    "cipher": "encryption",
    "aes": "encryption",
    "tls": "encryption",
    "mfa": "authentication",
    "2fa": "authentication",
    "sso": "authentication",
    "password": "authentication",
    "passwords": "authentication",
    "uptime": "availability",
    "sla": "availability",
    "downtime": "availability",
    "invoice": "payment",
    "invoices": "payment",
    "billing": "payment",
    "fee": "payment",
    "fees": "payment",
    "net-30": "payment",
    "confidential": "confidentiality",
    "nda": "confidentiality",
    "proprietary": "confidentiality",
    "audit": "compliance",
    "soc2": "compliance",
    "iso": "compliance",
    "gdpr": "privacy",
    "hipaa": "privacy",
    "carryover": "rollover",
    "carry-over": "rollover",
    "accrue": "accrual",
    "accrued": "accrual",
    "accruing": "accrual",
}

TOKEN_REGEX = re.compile(r"\S+")
WORD_REGEX = re.compile(r"[a-z0-9]+(?:[-/.][a-z0-9]+)*")
HEADING_REGEX = re.compile(
    r"^(?:(?:SECTION|ARTICLE|CLAUSE|PART)\s+\d+(?:\.\d+)*[:.\-\s]*|[0-9]+(?:\.[0-9]+)*\.?\s+)[A-Z][^\n]{3,90}$"
)


def light_stem(word: str) -> str:
    """Fast deterministic Porter-style suffix reduction for English legal/HR prose."""
    if word in DOMAIN_SYNONYMS:
        return DOMAIN_SYNONYMS[word]
    if len(word) <= 3:
        return word
    for suffix, replacement in (
        ("ational", "ate"),
        ("tional", "tion"),
        ("ization", "ize"),
        ("fulness", "ful"),
        ("iveness", "ive"),
        ("ousness", "ous"),
        ("ment", ""),
        ("ness", ""),
        ("ities", "ity"),
        ("ies", "y"),
        ("ing", ""),
        ("edly", ""),
        ("ed", ""),
        ("ly", ""),
        ("es", ""),
        ("s", ""),
    ):
        if word.endswith(suffix) and len(word) - len(suffix) >= 3:
            stemmed = word[: -len(suffix)] + replacement
            return DOMAIN_SYNONYMS.get(stemmed, stemmed)
    return word


def extract_terms(text: str) -> List[str]:
    """Extract normalized, stemmed content tokens from text."""
    raw = WORD_REGEX.findall(text.lower())
    terms: List[str] = []
    for tok in raw:
        if len(tok) == 1 and not tok.isdigit():
            continue
        if tok in STOPWORDS:
            continue
        terms.append(light_stem(tok))
    return terms


def detect_heading(page_text: str) -> str:
    """Find the most salient section heading in a page or chunk excerpt."""
    for line in page_text.splitlines():
        stripped = line.strip()
        if not stripped or len(stripped) > 100:
            continue
        if HEADING_REGEX.match(stripped):
            return stripped
        if stripped.isupper() and 5 <= len(stripped) <= 70 and any(c.isalpha() for c in stripped):
            return stripped.title()
    return ""


def parse_pdf_file(pdf_path: str) -> List[Dict[str, Any]]:
    """Parse a PDF file page-by-page using pypdf when invoked standalone."""
    try:
        from pypdf import PdfReader  # type: ignore
    except ImportError as exc:
        raise RuntimeError(
            "pypdf is required for standalone --pdf mode. Install via: pip install pypdf"
        ) from exc

    reader = PdfReader(pdf_path)
    pages: List[Dict[str, Any]] = []
    for idx, page in enumerate(reader.pages, start=1):
        text = page.extract_text() or ""
        pages.append({"page": idx, "text": text.strip()})
    return pages


def chunk_pages(
    pages: List[Dict[str, Any]],
    chunk_size: int = 1000,
    overlap: int = 500,
) -> List[Dict[str, Any]]:
    """
    Token-aware sliding-window chunker with exact overlap tracking (default 500 tokens).

    Preserves 1-indexed page numbers for every token so each chunk carries exact
    [page_start, page_end] and full list of covered page_numbers.
    """
    if chunk_size < 100:
        chunk_size = 100
    if overlap < 0:
        overlap = 0
    if overlap >= chunk_size:
        overlap = max(0, chunk_size - 50)

    # Flatten pages into a token stream preserving page provenance and paragraph breaks
    token_stream: List[Tuple[str, int, str]] = []
    last_heading = "Document Overview"

    for page_obj in pages:
        page_num = int(page_obj["page"])
        raw_text = str(page_obj.get("text", "")).strip()
        if not raw_text:
            continue

        heading_on_page = detect_heading(raw_text)
        if heading_on_page:
            last_heading = heading_on_page

        paragraphs = [p.strip() for p in re.split(r"\n\s*\n+", raw_text) if p.strip()]
        if not paragraphs:
            paragraphs = [raw_text]

        for p_idx, para in enumerate(paragraphs):
            para_heading = detect_heading(para)
            if para_heading:
                last_heading = para_heading
            words = TOKEN_REGEX.findall(para)
            for w_idx, word in enumerate(words):
                # Append paragraph newline marker to last token of a paragraph
                tok_text = word + ("\n\n" if (w_idx == len(words) - 1 and p_idx < len(paragraphs) - 1) else " ")
                token_stream.append((tok_text, page_num, last_heading))

        # Add page break separator to last token of the page
        if token_stream and token_stream[-1][1] == page_num:
            t_str, t_pg, t_hd = token_stream[-1]
            token_stream[-1] = (t_str.rstrip() + "\n", t_pg, t_hd)

    total_tokens = len(token_stream)
    if total_tokens == 0:
        return []

    step = max(1, chunk_size - overlap)
    chunks: List[Dict[str, Any]] = []
    start = 0
    chunk_idx = 0

    while start < total_tokens:
        end = min(start + chunk_size, total_tokens)
        window = token_stream[start:end]

        # Reconstruct text grouped cleanly by page
        page_numbers: List[int] = []
        seen_pages = set()
        parts: List[str] = []
        prev_page: Optional[int] = None

        for tok_text, pg, _ in window:
            if pg not in seen_pages:
                seen_pages.add(pg)
                page_numbers.append(pg)
            if prev_page is not None and pg != prev_page:
                parts.append(f"\n[Page {pg}]\n")
            parts.append(tok_text)
            prev_page = pg

        chunk_text = "".join(parts).strip()
        # Normalize excessive blank lines
        chunk_text = re.sub(r"\n{3,}", "\n\n", chunk_text)

        heading = detect_heading(chunk_text) or window[0][2] or f"Page {page_numbers[0]}"
        overlap_with_prev = 0 if chunk_idx == 0 else max(0, (chunks[-1]["token_end"] - start))

        chunks.append({
            "chunk_id": f"chunk-{chunk_idx + 1:03d}",
            "index": chunk_idx,
            "page_numbers": page_numbers,
            "page_start": page_numbers[0],
            "page_end": page_numbers[-1],
            "token_start": start,
            "token_end": end,
            "token_count": end - start,
            "overlap_tokens_with_prev": overlap_with_prev,
            "section_heading": heading,
            "text": chunk_text,
        })

        if end >= total_tokens:
            break
        start += step
        chunk_idx += 1

    return chunks


def _hash_feature(feature: str, dim: int = EMBEDDING_DIM) -> Tuple[int, float]:
    """Deterministic signed feature projection using BLAKE2b."""
    digest = hashlib.blake2b(feature.encode("utf-8"), digest_size=8).digest()
    val = int.from_bytes(digest[:4], "little")
    bucket = val % dim
    sign = 1.0 if (digest[4] & 1) == 0 else -1.0
    return bucket, sign


def compute_local_embedding(
    text: str,
    idf: Dict[str, float],
    dim: int = EMBEDDING_DIM,
) -> List[float]:
    """
    Compute a local 512-dimensional L2-normalized dense semantic vector.

    Combines IDF-weighted unigrams, contextual bigrams, and character 3-grams
    via signed random projection so morphologically related legal/HR terms
    maintain high cosine similarity with zero external API calls.
    """
    vec = [0.0] * dim
    terms = extract_terms(text)
    if not terms:
        return vec

    counts = Counter(terms)
    default_idf = 1.5

    # 1. Weighted unigrams
    for term, tf in counts.items():
        weight = (1.0 + math.log(tf)) * idf.get(term, default_idf)
        b1, s1 = _hash_feature(f"u1:{term}", dim)
        b2, s2 = _hash_feature(f"u2:{term}", dim)
        vec[b1] += s1 * weight
        vec[b2] += s2 * (weight * 0.5)

        # Character 3-grams for partial/morphological match
        if len(term) >= 4 and not term.isdigit():
            padded = f"<{term}>"
            ngram_weight = weight * 0.22
            for i in range(len(padded) - 2):
                tri = padded[i : i + 3]
                bt, st = _hash_feature(f"c3:{tri}", dim)
                vec[bt] += st * ngram_weight

    # 2. Contextual bigrams
    for i in range(len(terms) - 1):
        bigram = f"{terms[i]}_{terms[i + 1]}"
        w = 0.75 * ((idf.get(terms[i], default_idf) + idf.get(terms[i + 1], default_idf)) * 0.5)
        bb, sb = _hash_feature(f"bg:{bigram}", dim)
        vec[bb] += sb * w

    # L2 normalize
    norm = math.sqrt(sum(v * v for v in vec))
    if norm > 1e-12:
        vec = [round(v / norm, 6) for v in vec]
    return vec


def build_index(
    pages: List[Dict[str, Any]],
    chunk_size: int = 1000,
    overlap: int = 500,
    embedding_backend: str = "local-hybrid-512d",
) -> Dict[str, Any]:
    """Chunk pages, build corpus IDF, embed every chunk locally, and return the vector index."""
    chunks = chunk_pages(pages, chunk_size=chunk_size, overlap=overlap)
    n_docs = len(chunks)

    # Compute document frequency and per-chunk term frequency for BM25 + local dense vectors
    df: Counter = Counter()
    chunk_terms_list: List[List[str]] = []
    for ch in chunks:
        terms = extract_terms(ch["text"])
        chunk_terms_list.append(terms)
        for unique_term in set(terms):
            df[unique_term] += 1

    idf: Dict[str, float] = {
        term: round(math.log((n_docs + 1.0) / (freq + 1.0)) + 1.0, 6)
        for term, freq in df.items()
    }

    avgdl = (
        sum(len(t) for t in chunk_terms_list) / n_docs if n_docs > 0 else 1.0
    )

    used_backend = embedding_backend
    vectors: List[List[float]] = []

    if embedding_backend == "sentence-transformers":
        try:
            from sentence_transformers import SentenceTransformer  # type: ignore

            model = SentenceTransformer("all-MiniLM-L6-v2")
            raw_vecs = model.encode([c["text"] for c in chunks], normalize_embeddings=True)
            vectors = [[round(float(x), 6) for x in row] for row in raw_vecs]
        except Exception:
            used_backend = "local-hybrid-512d"

    if not vectors:
        for ch in chunks:
            vectors.append(compute_local_embedding(ch["text"], idf, EMBEDDING_DIM))

    indexed_chunks: List[Dict[str, Any]] = []
    for ch, terms, vec in zip(chunks, chunk_terms_list, vectors):
        tf_counts = Counter(terms)
        norm = math.sqrt(sum(v * v for v in vec))
        indexed_chunks.append({
            **ch,
            "term_count": len(terms),
            "tf": dict(tf_counts),
            "embedding": vec,
            "embedding_dim": len(vec),
            "embedding_norm": round(norm, 4),
        })

    return {
        "embedding_backend": used_backend,
        "embedding_dim": len(vectors[0]) if vectors else EMBEDDING_DIM,
        "chunk_size_tokens": chunk_size,
        "overlap_tokens": overlap,
        "page_count": len(pages),
        "chunk_count": len(indexed_chunks),
        "avgdl": round(avgdl, 3),
        "idf": idf,
        "chunks": indexed_chunks,
    }


def cosine_similarity(a: List[float], b: List[float]) -> float:
    if len(a) != len(b) or not a:
        return 0.0
    dot = sum(x * y for x, y in zip(a, b))
    return max(0.0, min(1.0, dot))


def query_index(
    index_data: Dict[str, Any],
    question: str,
    top_k: int = 4,
) -> Dict[str, Any]:
    """
    Retrieve top-K passages using local dense cosine similarity + BM25 hybrid ranking.
    """
    chunks = index_data.get("chunks", [])
    if not chunks:
        return {"query_terms": [], "results": []}

    idf: Dict[str, float] = index_data.get("idf", {})
    avgdl: float = float(index_data.get("avgdl", 100.0)) or 100.0
    dim: int = int(index_data.get("embedding_dim", EMBEDDING_DIM))

    query_terms = extract_terms(question)
    unique_q_terms = list(dict.fromkeys(query_terms))
    q_vec = compute_local_embedding(question, idf, dim=dim)

    # BM25 parameters
    k1 = 1.5
    b = 0.75

    scored: List[Dict[str, Any]] = []
    raw_bm25_scores: List[float] = []

    q_lower = question.lower()
    # Extract numbers/identifiers (e.g., "72", "30", "soc", "401k") for precision matching
    q_numbers = set(re.findall(r"\b\d+(?:\.\d+)?\b", q_lower))

    for ch in chunks:
        cos_sim = cosine_similarity(q_vec, ch.get("embedding", []))
        tf_map: Dict[str, int] = ch.get("tf", {})
        dl = float(ch.get("term_count", 1)) or 1.0

        bm25 = 0.0
        matched_terms: List[str] = []
        for qt in unique_q_terms:
            freq = tf_map.get(qt, 0)
            if freq > 0:
                matched_terms.append(qt)
                term_idf = idf.get(qt, 1.5)
                denom = freq + k1 * (1.0 - b + b * (dl / avgdl))
                bm25 += term_idf * ((freq * (k1 + 1.0)) / denom)

        # Coverage ratio: what fraction of meaningful query terms actually exist in chunk
        coverage = (len(matched_terms) / len(unique_q_terms)) if unique_q_terms else 0.0

        # Exact number bonus if query asks about a specific number present in chunk
        num_bonus = 0.0
        if q_numbers:
            chunk_text_lower = ch["text"].lower()
            hits = sum(1 for num in q_numbers if re.search(rf"\b{re.escape(num)}\b", chunk_text_lower))
            num_bonus = 0.08 * (hits / len(q_numbers))

        raw_bm25_scores.append(bm25)
        scored.append({
            "chunk_id": ch["chunk_id"],
            "index": ch["index"],
            "page_numbers": ch["page_numbers"],
            "page_start": ch["page_start"],
            "page_end": ch["page_end"],
            "token_start": ch["token_start"],
            "token_end": ch["token_end"],
            "token_count": ch["token_count"],
            "overlap_tokens_with_prev": ch["overlap_tokens_with_prev"],
            "section_heading": ch["section_heading"],
            "text": ch["text"],
            "cosine_similarity": round(cos_sim, 4),
            "bm25_raw": bm25,
            "term_coverage": round(coverage, 4),
            "matched_terms": matched_terms,
            "num_bonus": num_bonus,
        })

    # Normalize BM25 smoothly (saturating curve so weak matches stay low even if max is low)
    for item in scored:
        bm25_norm = 1.0 - math.exp(-item["bm25_raw"] / 4.5)
        hybrid = (
            0.52 * item["cosine_similarity"]
            + 0.33 * bm25_norm
            + 0.15 * item["term_coverage"]
            + item["num_bonus"]
        )
        # Penalize chunks with zero lexical overlap when query has clear domain terms
        if unique_q_terms and len(item["matched_terms"]) == 0:
            hybrid *= 0.35

        item["bm25_score"] = round(bm25_norm, 4)
        item["score"] = round(min(0.9999, hybrid), 4)
        del item["bm25_raw"]
        del item["num_bonus"]

    scored.sort(key=lambda r: r["score"], reverse=True)
    return {
        "query_terms": unique_q_terms,
        "results": scored[: max(1, top_k)],
    }


def main() -> None:
    parser = argparse.ArgumentParser(description="ClauseVault Local RAG Ingestion & Retrieval")
    parser.add_argument(
        "--mode",
        choices=["ingest-pdf", "ingest-json", "query", "query-json"],
        default="ingest-pdf",
    )
    parser.add_argument("--pdf", type=str, help="Path to PDF file (for ingest-pdf)")
    parser.add_argument("--index", type=str, help="Path to index JSON file (for query)")
    parser.add_argument("--out", type=str, help="Output index JSON path")
    parser.add_argument("--question", type=str, help="Question text (for query)")
    parser.add_argument("--chunk-size", type=int, default=1000)
    parser.add_argument("--overlap", type=int, default=500)
    parser.add_argument("--top-k", type=int, default=4)
    parser.add_argument("--backend", type=str, default="local-hybrid-512d")

    args = parser.parse_args()

    if args.mode == "ingest-json":
        payload = json.loads(sys.stdin.read())
        pages = payload.get("pages", [])
        chunk_size = int(payload.get("chunkSize", args.chunk_size))
        overlap = int(payload.get("overlap", args.overlap))
        result = build_index(pages, chunk_size=chunk_size, overlap=overlap, embedding_backend=args.backend)
        sys.stdout.write(json.dumps(result))
        return

    if args.mode == "query-json":
        payload = json.loads(sys.stdin.read())
        index_data = payload["index"]
        question = str(payload["question"])
        top_k = int(payload.get("topK", args.top_k))
        result = query_index(index_data, question=question, top_k=top_k)
        sys.stdout.write(json.dumps(result))
        return

    if args.mode == "ingest-pdf":
        if not args.pdf:
            parser.error("--pdf is required in ingest-pdf mode")
        pages = parse_pdf_file(args.pdf)
        index_data = build_index(pages, chunk_size=args.chunk_size, overlap=args.overlap, embedding_backend=args.backend)
        if args.out:
            with open(args.out, "w", encoding="utf-8") as f:
                json.dump(index_data, f, indent=2)
            print(
                f"Indexed {index_data['page_count']} pages into {index_data['chunk_count']} chunks "
                f"(chunk_size={args.chunk_size}, overlap={args.overlap}, backend={index_data['embedding_backend']}) -> {args.out}"
            )
        else:
            sys.stdout.write(json.dumps(index_data))
        return

    if args.mode == "query":
        if not args.index or not args.question:
            parser.error("--index and --question are required in query mode")
        with open(args.index, "r", encoding="utf-8") as f:
            index_data = json.load(f)
        result = query_index(index_data, question=args.question, top_k=args.top_k)
        sys.stdout.write(json.dumps(result, indent=2))


if __name__ == "__main__":
    main()
