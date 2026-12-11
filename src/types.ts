export interface PageContent {
  page: number;
  text: string;
}

export interface ChunkRecord {
  chunk_id: string;
  index: number;
  page_numbers: number[];
  page_start: number;
  page_end: number;
  token_start: number;
  token_end: number;
  token_count: number;
  overlap_tokens_with_prev: number;
  section_heading: string;
  text: string;
  term_count: number;
  embedding_dim: number;
  embedding_norm: number;
  embedding_preview?: number[];
}

export interface RetrievedPassage {
  chunk_id: string;
  index: number;
  page_numbers: number[];
  page_start: number;
  page_end: number;
  token_start: number;
  token_end: number;
  token_count: number;
  overlap_tokens_with_prev: number;
  section_heading: string;
  text: string;
  cosine_similarity: number;
  bm25_score: number;
  term_coverage: number;
  matched_terms: string[];
  score: number;
}

export interface Citation {
  chunkId: string;
  pageNumbers: number[];
  quote: string;
  sectionHeading?: string;
}

export interface EvalCase {
  id: string;
  question: string;
  scope: 'out_of_scope' | 'in_scope';
  category: string;
  expectedNote?: string;
}

export interface DocumentSummary {
  id: string;
  title: string;
  filename: string;
  category: 'HR Policy' | 'Vendor Contract' | 'Security Policy' | 'Uploaded PDF';
  isSample: boolean;
  pageCount: number;
  chunkCount: number;
  totalTokens: number;
  chunkSizeTokens: number;
  overlapTokens: number;
  embeddingBackend: string;
  embeddingDim: number;
  indexedAt: string;
  ingestDurationMs: number;
  starterQuestions: { question: string; scope: 'in_scope' | 'out_of_scope' }[];
  defaultEvalCases: EvalCase[];
}

export interface DocumentDetail extends DocumentSummary {
  pages: PageContent[];
  chunks: ChunkRecord[];
}

export interface QueryResponse {
  found: boolean;
  answer: string;
  citations: Citation[];
  retrievedPassages: RetrievedPassage[];
  declinedBy: 'local_similarity_gate' | 'grounded_verifier' | 'citation_integrity_gate' | null;
  topScore: number;
  queryTerms: string[];
  retrievalMs: number;
  generationMs: number;
}

export interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  timestamp: string;
  response?: QueryResponse;
  error?: string;
}

export interface EvalResultRow {
  id: string;
  question: string;
  scope: 'out_of_scope' | 'in_scope';
  category: string;
  passed: boolean;
  found: boolean;
  answer: string;
  citedPages: number[];
  topScore: number;
  declinedBy: QueryResponse['declinedBy'];
  latencyMs: number;
}

export interface EvalReport {
  documentId: string;
  documentTitle: string;
  runAt: string;
  outOfScopeTotal: number;
  outOfScopeDeclined: number;
  inScopeTotal: number;
  inScopeGrounded: number;
  summaryHeadline: string;
  rows: EvalResultRow[];
}

export interface PipelineScriptFile {
  name: string;
  path: string;
  language: string;
  description: string;
  content: string;
}
