import { GoogleGenAI, ThinkingLevel, Type } from '@google/genai';
import type { Citation, QueryResponse, RetrievedPassage } from '../src/types.ts';

const NOT_FOUND_MESSAGE = 'Not found in the document.';
const MIN_LOCAL_SIMILARITY_GATE = 0.13;

let cachedClient: GoogleGenAI | null = null;

function getAiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error(
      'GEMINI_API_KEY is not configured on the server. Please configure it in Settings > Secrets.',
    );
  }
  if (!cachedClient) {
    cachedClient = new GoogleGenAI({
      apiKey,
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build',
        },
      },
    });
  }
  return cachedClient;
}

const GROUNDED_SYSTEM_INSTRUCTION = `You are ClauseVault, an enterprise Legal, HR, and Compliance RAG verifier.
Your job is to answer the user's question USING EXCLUSIVELY the numbered retrieved passages provided in the prompt.

STRICT ZERO-HALLUCINATION RULES:
1. If the retrieved passages do NOT explicitly contain the answer to the user's question, you MUST set "found": false, "answer": "Not found in the document.", and "citations": [].
2. NEVER infer, speculate, combine with general industry knowledge, or assume policies/terms that are not explicitly written in the passages.
3. If the question asks about a topic that is NOT covered (e.g., cryptocurrency salary, stock options, pets, travel rates, dress code, or a detail absent from the passages), you MUST decline with "found": false and "answer": "Not found in the document.".
4. When "found": true:
   - Write a crisp, direct, factual enterprise answer strictly supported by the passages.
   - Cite exact page numbers inline in square brackets after every factual claim, e.g., [Page 4] or [Pages 4-5].
   - Populate "citations" with 1 to 4 exact source references. Each citation MUST reference one of the provided chunkId values, include the exact pageNumbers from that chunk where the quote appears, and include a verbatim quote (10 to 45 words) copied directly from that passage.
5. Never invent a chunkId or page number that does not appear in the provided passages.`;

interface RawGroundedJson {
  found?: boolean;
  answer?: string;
  citations?: Array<{
    chunkId?: string;
    pageNumbers?: number[];
    quote?: string;
  }>;
}

export async function generateGroundedAnswer(
  documentTitle: string,
  question: string,
  passages: RetrievedPassage[],
  queryTerms: string[],
  retrievalMs: number,
): Promise<QueryResponse> {
  const topScore = passages.length > 0 ? passages[0].score : 0;

  // Guardrail Stage 1: Local embedding similarity & lexical coverage gate
  const hasAnyRelevantPassage =
    passages.length > 0 &&
    topScore >= MIN_LOCAL_SIMILARITY_GATE &&
    passages.some((p) => p.matched_terms.length > 0 || p.cosine_similarity >= 0.2);

  if (!hasAnyRelevantPassage) {
    return {
      found: false,
      answer: NOT_FOUND_MESSAGE,
      citations: [],
      retrievedPassages: passages,
      declinedBy: 'local_similarity_gate',
      topScore,
      queryTerms,
      retrievalMs,
      generationMs: 0,
    };
  }

  const ai = getAiClient();
  const genStart = Date.now();

  const contextSection = passages
    .map((p) => {
      const pagesLabel =
        p.page_numbers.length === 1
          ? `Page ${p.page_numbers[0]}`
          : `Pages ${p.page_numbers.join(', ')}`;
      return `=== SOURCE CHUNK: ${p.chunk_id} | ${pagesLabel} | Section: ${p.section_heading} | Similarity: ${p.score.toFixed(3)} ===\n${p.text}`;
    })
    .join('\n\n');

  const userPrompt = `DOCUMENT TITLE: ${documentTitle}

RETRIEVED PASSAGES (ONLY ALLOWED SOURCE OF TRUTH):
${contextSection}

USER QUESTION:
${question}

Return strictly valid JSON matching the schema. If the exact answer is not explicitly present in the retrieved passages above, set found=false and answer="${NOT_FOUND_MESSAGE}".`;

  const response = await ai.models.generateContent({
    model: 'gemini-4-hydrogen',
    contents: userPrompt,
    config: {
      systemInstruction: GROUNDED_SYSTEM_INSTRUCTION,
      thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
      responseMimeType: 'application/json',
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          found: {
            type: Type.BOOLEAN,
            description:
              'True ONLY if the retrieved passages explicitly contain the answer. False if the answer is absent or out of scope.',
          },
          answer: {
            type: Type.STRING,
            description:
              'Concise grounded answer with inline [Page X] citations, or exactly "Not found in the document." when found is false.',
          },
          citations: {
            type: Type.ARRAY,
            description: 'Verbatim quotes from the retrieved chunks supporting the answer. Empty array when found is false.',
            items: {
              type: Type.OBJECT,
              properties: {
                chunkId: {
                  type: Type.STRING,
                  description: 'Exact chunk_id from the retrieved passages (e.g., chunk-002).',
                },
                pageNumbers: {
                  type: Type.ARRAY,
                  items: { type: Type.INTEGER },
                  description: '1-indexed page numbers from the cited chunk.',
                },
                quote: {
                  type: Type.STRING,
                  description: 'Exact verbatim supporting sentence or clause copied from the passage.',
                },
              },
              required: ['chunkId', 'pageNumbers', 'quote'],
            },
          },
        },
        required: ['found', 'answer', 'citations'],
      },
    },
  });

  const generationMs = Date.now() - genStart;
  const rawText = (response.text ?? '').trim();

  let parsed: RawGroundedJson;
  try {
    parsed = JSON.parse(rawText) as RawGroundedJson;
  } catch {
    throw new Error('Model returned malformed structured response during grounded verification.');
  }

  // Guardrail Stage 2: Model explicitly declined as not found
  if (!parsed.found || !parsed.answer || parsed.answer.trim().toLowerCase().startsWith('not found in the document')) {
    return {
      found: false,
      answer: NOT_FOUND_MESSAGE,
      citations: [],
      retrievedPassages: passages,
      declinedBy: 'grounded_verifier',
      topScore,
      queryTerms,
      retrievalMs,
      generationMs,
    };
  }

  // Guardrail Stage 3: Verify every citation maps to an actually retrieved chunk and valid page number
  const passageMap = new Map(passages.map((p) => [p.chunk_id, p]));
  const verifiedCitations: Citation[] = [];

  for (const cit of parsed.citations ?? []) {
    if (!cit.chunkId || !cit.quote) continue;
    const matchedPassage = passageMap.get(cit.chunkId);
    if (!matchedPassage) continue;

    const validPages = (cit.pageNumbers ?? []).filter((pg) =>
      matchedPassage.page_numbers.includes(pg),
    );
    const pageNumbers = validPages.length > 0 ? validPages : matchedPassage.page_numbers;

    verifiedCitations.push({
      chunkId: matchedPassage.chunk_id,
      pageNumbers,
      quote: cit.quote.trim(),
      sectionHeading: matchedPassage.section_heading,
    });
  }

  if (verifiedCitations.length === 0) {
    return {
      found: false,
      answer: NOT_FOUND_MESSAGE,
      citations: [],
      retrievedPassages: passages,
      declinedBy: 'citation_integrity_gate',
      topScore,
      queryTerms,
      retrievalMs,
      generationMs,
    };
  }

  // Ensure answer explicitly contains page citations if model omitted brackets
  let finalAnswer = parsed.answer.trim();
  if (!/\[Pages?\s+\d+/i.test(finalAnswer)) {
    const allPages = Array.from(
      new Set(verifiedCitations.flatMap((c) => c.pageNumbers)),
    ).sort((a, b) => a - b);
    const pageTag =
      allPages.length === 1
        ? `[Page ${allPages[0]}]`
        : `[Pages ${allPages.join(', ')}]`;
    finalAnswer = `${finalAnswer} ${pageTag}`;
  }

  return {
    found: true,
    answer: finalAnswer,
    citations: verifiedCitations,
    retrievedPassages: passages,
    declinedBy: null,
    topScore,
    queryTerms,
    retrievalMs,
    generationMs,
  };
}
