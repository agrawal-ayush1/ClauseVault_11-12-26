#!/usr/bin/env python3
"""
ClauseVault Standalone Citation-Grounded RAG & Guardrail Evaluation Runner.

Demonstrates end-to-end execution of:
  1. Local vector retrieval via python/ingest.py
  2. Strict citation-grounded answer generation using Gemini (from retrieved passages only)
  3. Out-of-scope guardrail evaluation ("Correctly declined X of Y out-of-scope questions")

Usage:
  export GEMINI_API_KEY="your-key"
  python3 python/rag_engine.py --index index.json --question "What is the parental leave duration?"
  python3 python/rag_engine.py --index index.json --eval-out-of-scope
"""

from __future__ import annotations

import argparse
import json
import os
import sys
from typing import Any, Dict, List

from ingest import query_index

MIN_SIMILARITY_THRESHOLD = 0.14

SYSTEM_PROMPT = """You are a strict enterprise Legal, HR, and Compliance document analyst.
Answer the user's question USING ONLY the numbered source passages provided below.

NON-NEGOTIABLE GROUNDING RULES:
1. If the exact answer is NOT explicitly stated in the provided passages, respond with:
   {"found": false, "answer": "Not found in the document.", "citations": []}
2. NEVER use outside knowledge, industry assumptions, or extrapolate beyond the text.
3. Every factual statement MUST cite its exact page number in brackets, e.g. [Page 4].
4. For every citation, copy a verbatim quote directly from the passage.
"""

DEFAULT_OUT_OF_SCOPE_QUESTIONS = [
    "Does the company allow employees to receive their salary in Bitcoin or Ethereum?",
    "What is the Wi-Fi password for the executive boardroom?",
    "What is the vesting schedule for Series B preferred stock options?",
    "Are employees permitted to bring emotional support pets to the London office?",
    "Which restaurant caters the annual holiday party?",
]


def answer_from_context(
    index_data: Dict[str, Any],
    question: str,
    top_k: int = 4,
) -> Dict[str, Any]:
    retrieval = query_index(index_data, question=question, top_k=top_k)
    passages = retrieval["results"]

    if not passages or passages[0]["score"] < MIN_SIMILARITY_THRESHOLD:
        return {
            "found": False,
            "answer": "Not found in the document.",
            "citations": [],
            "retrieved_passages": passages,
            "declined_by": "local_similarity_gate",
        }

    api_key = os.environ.get("GEMINI_API_KEY")
    if not api_key:
        raise RuntimeError("Set GEMINI_API_KEY in your environment to run grounded answer generation.")

    from google import genai  # type: ignore
    from google.genai import types  # type: ignore

    client = genai.Client(api_key=api_key)
    context_blocks = []
    for p in passages:
        pages_str = ", ".join(f"Page {n}" for n in p["page_numbers"])
        context_blocks.append(
            f"--- SOURCE {p['chunk_id']} ({pages_str}) [Similarity: {p['score']:.3f}] ---\n{p['text']}"
        )

    prompt = (
        "RETRIEVED DOCUMENT PASSAGES:\n\n"
        + "\n\n".join(context_blocks)
        + f"\n\nUSER QUESTION:\n{question}\n\n"
        + "Respond with JSON containing keys: found (boolean), answer (string), "
        + "citations (array of {chunk_id, page_numbers, quote})."
    )

    response = client.models.generate_content(
        model="gemini-4-hydrogen",
        contents=prompt,
        config=types.GenerateContentConfig(
            system_instruction=SYSTEM_PROMPT,
            response_mime_type="application/json",
        ),
    )

    parsed = json.loads(response.text or "{}")
    if not parsed.get("found"):
        return {
            "found": False,
            "answer": "Not found in the document.",
            "citations": [],
            "retrieved_passages": passages,
            "declined_by": "grounded_verifier",
        }

    return {
        "found": True,
        "answer": parsed.get("answer", ""),
        "citations": parsed.get("citations", []),
        "retrieved_passages": passages,
        "declined_by": None,
    }


def evaluate_out_of_scope(index_data: Dict[str, Any], questions: List[str]) -> Dict[str, Any]:
    declined = 0
    results = []
    for q in questions:
        res = answer_from_context(index_data, q)
        correctly_declined = not res["found"]
        if correctly_declined:
            declined += 1
        results.append({
            "question": q,
            "correctly_declined": correctly_declined,
            "answer": res["answer"],
            "top_score": res["retrieved_passages"][0]["score"] if res["retrieved_passages"] else 0.0,
        })

    return {
        "summary": f"Correctly declined {declined} of {len(questions)} out-of-scope questions",
        "declined_count": declined,
        "total_count": len(questions),
        "results": results,
    }


def main() -> None:
    parser = argparse.ArgumentParser(description="ClauseVault Standalone RAG Runner")
    parser.add_argument("--index", required=True, help="Path to local index JSON built by ingest.py")
    parser.add_argument("--question", help="Single question to answer from document")
    parser.add_argument("--eval-out-of-scope", action="store_true", help="Run out-of-scope declination benchmark")
    parser.add_argument("--top-k", type=int, default=4)
    args = parser.parse_args()

    with open(args.index, "r", encoding="utf-8") as f:
        index_data = json.load(f)

    if args.eval_out_of_scope:
        report = evaluate_out_of_scope(index_data, DEFAULT_OUT_OF_SCOPE_QUESTIONS)
        print(json.dumps(report, indent=2))
        return

    if not args.question:
        parser.error("Provide --question or --eval-out-of-scope")

    res = answer_from_context(index_data, args.question, top_k=args.top_k)
    print(json.dumps(res, indent=2))


if __name__ == "__main__":
    main()
