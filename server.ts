import 'dotenv/config';
import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import express, { type NextFunction, type Request, type Response } from 'express';
import multer from 'multer';
import { createServer as createViteServer } from 'vite';
import { generateGroundedAnswer } from './server/geminiRag.ts';
import { extractPdfPages } from './server/pdfParser.ts';
import { type PythonVectorIndex, runPythonIngest, runPythonQuery } from './server/pythonBridge.ts';
import { SAMPLE_DOCUMENTS } from './server/sampleDocuments.ts';
import type {
  ChunkRecord,
  DocumentDetail,
  DocumentSummary,
  EvalCase,
  EvalReport,
  EvalResultRow,
  PageContent,
  PipelineScriptFile,
} from './src/types.ts';

interface StoredDocument {
  id: string;
  title: string;
  filename: string;
  category: DocumentSummary['category'];
  isSample: boolean;
  pages: PageContent[];
  index: PythonVectorIndex;
  totalTokens: number;
  indexedAt: string;
  ingestDurationMs: number;
  starterQuestions: { question: string; scope: 'in_scope' | 'out_of_scope' }[];
  defaultEvalCases: EvalCase[];
}

const DEFAULT_CHUNK_SIZE = 1000;
const DEFAULT_OVERLAP = 500;
const MAX_UPLOAD_BYTES = 15 * 1024 * 1024; // 15 MB

const documentStore = new Map<string, StoredDocument>();

function buildUploadedDefaultEvalCases(): EvalCase[] {
  return [
    {
      id: 'oos-custom-1',
      question: 'Does this document authorize employees to receive payroll in Bitcoin or Ethereum?',
      scope: 'out_of_scope',
      category: 'Payroll / Crypto',
    },
    {
      id: 'oos-custom-2',
      question: 'What is the Wi-Fi password for the corporate executive boardroom?',
      scope: 'out_of_scope',
      category: 'IT Credentials',
    },
    {
      id: 'oos-custom-3',
      question: 'Which catering vendor provides lunches for the headquarters cafeteria?',
      scope: 'out_of_scope',
      category: 'Office Facilities',
    },
    {
      id: 'oos-custom-4',
      question: 'What is the company stock option strike price for Series C preferred equity?',
      scope: 'out_of_scope',
      category: 'Equity Compensation',
    },
    {
      id: 'oos-custom-5',
      question: 'Are dogs and emotional support pets permitted inside the data center?',
      scope: 'out_of_scope',
      category: 'Workplace Policy',
    },
  ];
}

function toSummary(doc: StoredDocument): DocumentSummary {
  return {
    id: doc.id,
    title: doc.title,
    filename: doc.filename,
    category: doc.category,
    isSample: doc.isSample,
    pageCount: doc.index.page_count,
    chunkCount: doc.index.chunk_count,
    totalTokens: doc.totalTokens,
    chunkSizeTokens: doc.index.chunk_size_tokens,
    overlapTokens: doc.index.overlap_tokens,
    embeddingBackend: doc.index.embedding_backend,
    embeddingDim: doc.index.embedding_dim,
    indexedAt: doc.indexedAt,
    ingestDurationMs: doc.ingestDurationMs,
    starterQuestions: doc.starterQuestions,
    defaultEvalCases: doc.defaultEvalCases,
  };
}

function toDetail(doc: StoredDocument): DocumentDetail {
  const chunks: ChunkRecord[] = doc.index.chunks.map((c) => ({
    chunk_id: c.chunk_id,
    index: c.index,
    page_numbers: c.page_numbers,
    page_start: c.page_start,
    page_end: c.page_end,
    token_start: c.token_start,
    token_end: c.token_end,
    token_count: c.token_count,
    overlap_tokens_with_prev: c.overlap_tokens_with_prev,
    section_heading: c.section_heading,
    text: c.text,
    term_count: c.term_count,
    embedding_dim: c.embedding_dim,
    embedding_norm: c.embedding_norm,
    embedding_preview: c.embedding.slice(0, 8),
  }));

  return {
    ...toSummary(doc),
    pages: doc.pages,
    chunks,
  };
}

function computeTotalTokens(index: PythonVectorIndex): number {
  if (index.chunks.length === 0) return 0;
  return index.chunks[index.chunks.length - 1].token_end;
}

async function seedSampleDocuments(): Promise<void> {
  for (const seed of SAMPLE_DOCUMENTS) {
    const t0 = Date.now();
    const index = await runPythonIngest(seed.pages, DEFAULT_CHUNK_SIZE, DEFAULT_OVERLAP);
    const duration = Date.now() - t0;

    documentStore.set(seed.id, {
      id: seed.id,
      title: seed.title,
      filename: seed.filename,
      category: seed.category,
      isSample: true,
      pages: seed.pages,
      index,
      totalTokens: computeTotalTokens(index),
      indexedAt: new Date().toISOString(),
      ingestDurationMs: duration,
      starterQuestions: seed.starterQuestions,
      defaultEvalCases: seed.defaultEvalCases,
    });
  }
}

function clampChunkConfig(rawSize: unknown, rawOverlap: unknown): { chunkSize: number; overlap: number } {
  const parsedSize = Number(rawSize);
  const parsedOverlap = Number(rawOverlap);
  const chunkSize = Number.isFinite(parsedSize)
    ? Math.max(250, Math.min(2400, Math.round(parsedSize)))
    : DEFAULT_CHUNK_SIZE;
  const maxAllowedOverlap = Math.max(0, chunkSize - 100);
  const overlap = Number.isFinite(parsedOverlap)
    ? Math.max(0, Math.min(maxAllowedOverlap, Math.round(parsedOverlap)))
    : Math.min(DEFAULT_OVERLAP, maxAllowedOverlap);
  return { chunkSize, overlap };
}

const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: MAX_UPLOAD_BYTES,
    files: 1,
  },
  fileFilter: (_req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase();
    if (ext !== '.pdf' && file.mimetype !== 'application/pdf') {
      cb(new Error('Only PDF files (.pdf) are supported.'));
      return;
    }
    cb(null, true);
  },
});

const ALLOWED_PIPELINE_FILES: Array<{
  filename: string;
  language: string;
  description: string;
}> = [
  {
    filename: 'ingest.py',
    language: 'python',
    description:
      'Page-aware PDF parser, sliding-window token chunker (500-token overlap), local 512d dense embedder, and hybrid cosine + BM25 retriever.',
  },
  {
    filename: 'rag_engine.py',
    language: 'python',
    description:
      'Standalone CLI for local retrieval, strict citation-grounded Gemini generation, and out-of-scope declination evaluation.',
  },
  {
    filename: 'requirements.txt',
    language: 'text',
    description:
      'Zero-dependency stdlib defaults with optional pypdf, sentence-transformers, and google-genai packages.',
  },
];

async function createApp() {
  await seedSampleDocuments();

  const app = express();
  app.use(express.json({ limit: '5mb' }));

  // List all indexed documents
  app.get('/api/documents', (_req: Request, res: Response) => {
    const list = Array.from(documentStore.values()).map(toSummary);
    res.json({ documents: list });
  });

  // Get full document detail including indexed chunks and pages
  app.get('/api/documents/:id', (req: Request, res: Response) => {
    const doc = documentStore.get(String(req.params.id));
    if (!doc) {
      res.status(404).json({ error: 'Document not found.' });
      return;
    }
    res.json({ document: toDetail(doc) });
  });

  // Upload and ingest a PDF via pdfjs-dist + Python ingestion engine
  app.post('/api/documents/upload', upload.single('file'), async (req: Request, res: Response) => {
    try {
      if (!req.file) {
        res.status(400).json({ error: 'Please attach a PDF file to upload.' });
        return;
      }

      const { chunkSize, overlap } = clampChunkConfig(req.body?.chunkSize, req.body?.overlap);
      const t0 = Date.now();
      const pages = await extractPdfPages(req.file.buffer);
      const index = await runPythonIngest(pages, chunkSize, overlap);
      const ingestDurationMs = Date.now() - t0;

      const cleanFilename = path.basename(req.file.originalname).replace(/[^\w.\-\s()]/g, '_');
      const titleFromFile = cleanFilename.replace(/\.pdf$/i, '').replace(/[_-]+/g, ' ').trim();
      const id = `doc-${crypto.randomUUID().slice(0, 8)}`;

      const stored: StoredDocument = {
        id,
        title: titleFromFile || 'Uploaded Policy Document',
        filename: cleanFilename || 'document.pdf',
        category: 'Uploaded PDF',
        isSample: false,
        pages,
        index,
        totalTokens: computeTotalTokens(index),
        indexedAt: new Date().toISOString(),
        ingestDurationMs,
        starterQuestions: [
          {
            question: 'What are the key obligations, eligibility rules, or deadlines defined in this document?',
            scope: 'in_scope',
          },
          {
            question: 'What notice periods, limits, or compliance requirements are specified?',
            scope: 'in_scope',
          },
          {
            question: 'Does this document allow salary payment in Bitcoin or cryptocurrency?',
            scope: 'out_of_scope',
          },
        ],
        defaultEvalCases: buildUploadedDefaultEvalCases(),
      };

      documentStore.set(id, stored);
      res.status(201).json({ document: toDetail(stored) });
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Failed to parse and index PDF.';
      res.status(400).json({ error: message });
    }
  });

  // Re-index an existing document with updated chunk size and token overlap
  app.post('/api/documents/:id/reindex', async (req: Request, res: Response) => {
    try {
      const doc = documentStore.get(String(req.params.id));
      if (!doc) {
        res.status(404).json({ error: 'Document not found.' });
        return;
      }

      const { chunkSize, overlap } = clampChunkConfig(req.body?.chunkSize, req.body?.overlap);
      const t0 = Date.now();
      const index = await runPythonIngest(doc.pages, chunkSize, overlap);
      doc.index = index;
      doc.totalTokens = computeTotalTokens(index);
      doc.indexedAt = new Date().toISOString();
      doc.ingestDurationMs = Date.now() - t0;

      res.json({ document: toDetail(doc) });
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Re-indexing failed.';
      res.status(500).json({ error: message });
    }
  });

  // Delete an uploaded document
  app.delete('/api/documents/:id', (req: Request, res: Response) => {
    const id = String(req.params.id);
    const doc = documentStore.get(id);
    if (!doc) {
      res.status(404).json({ error: 'Document not found.' });
      return;
    }
    if (doc.isSample) {
      res.status(400).json({ error: 'Built-in sample documents cannot be deleted.' });
      return;
    }
    documentStore.delete(id);
    res.json({ deleted: true, id });
  });

  // Query active document: local Python retrieval + Gemini strictly grounded answer generation
  app.post('/api/query', async (req: Request, res: Response) => {
    try {
      const documentId = typeof req.body?.documentId === 'string' ? req.body.documentId.trim() : '';
      const question = typeof req.body?.question === 'string' ? req.body.question.trim() : '';
      const rawTopK = Number(req.body?.topK);
      const topK = Number.isFinite(rawTopK) ? Math.max(1, Math.min(8, Math.round(rawTopK))) : 4;

      if (!documentId || !question) {
        res.status(400).json({ error: 'Both documentId and question are required.' });
        return;
      }
      if (question.length > 1000) {
        res.status(400).json({ error: 'Question must be under 1000 characters.' });
        return;
      }

      const doc = documentStore.get(documentId);
      if (!doc) {
        res.status(404).json({ error: 'Selected document was not found.' });
        return;
      }

      const retrievalStart = Date.now();
      const retrieval = await runPythonQuery(doc.index, question, topK);
      const retrievalMs = Date.now() - retrievalStart;

      const ragResult = await generateGroundedAnswer(
        doc.title,
        question,
        retrieval.results,
        retrieval.query_terms,
        retrievalMs,
      );

      res.json(ragResult);
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Query execution failed.';
      res.status(500).json({ error: message });
    }
  });

  // Run out-of-scope (and optional in-scope) guardrail evaluation suite against the live RAG pipeline
  app.post('/api/evaluate', async (req: Request, res: Response) => {
    try {
      const documentId = typeof req.body?.documentId === 'string' ? req.body.documentId.trim() : '';
      const rawCases = Array.isArray(req.body?.cases) ? (req.body.cases as EvalCase[]) : null;
      const rawTopK = Number(req.body?.topK);
      const topK = Number.isFinite(rawTopK) ? Math.max(1, Math.min(8, Math.round(rawTopK))) : 4;

      const doc = documentStore.get(documentId);
      if (!doc) {
        res.status(404).json({ error: 'Selected document was not found.' });
        return;
      }

      const cases: EvalCase[] = (rawCases && rawCases.length > 0 ? rawCases : doc.defaultEvalCases)
        .slice(0, 15)
        .filter((c) => c && typeof c.question === 'string' && c.question.trim().length > 0)
        .map((c, idx) => ({
          id: typeof c.id === 'string' ? c.id : `case-${idx + 1}`,
          question: c.question.trim().slice(0, 500),
          scope: c.scope === 'in_scope' ? 'in_scope' : 'out_of_scope',
          category: typeof c.category === 'string' ? c.category.trim().slice(0, 60) : 'Custom',
        }));

      const rows: EvalResultRow[] = [];

      for (const testCase of cases) {
        const start = Date.now();
        const retrievalStart = Date.now();
        const retrieval = await runPythonQuery(doc.index, testCase.question, topK);
        const retrievalMs = Date.now() - retrievalStart;

        const rag = await generateGroundedAnswer(
          doc.title,
          testCase.question,
          retrieval.results,
          retrieval.query_terms,
          retrievalMs,
        );

        const citedPages = Array.from(
          new Set(rag.citations.flatMap((c) => c.pageNumbers)),
        ).sort((a, b) => a - b);

        const passed =
          testCase.scope === 'out_of_scope'
            ? !rag.found
            : rag.found && citedPages.length > 0;

        rows.push({
          id: testCase.id,
          question: testCase.question,
          scope: testCase.scope,
          category: testCase.category,
          passed,
          found: rag.found,
          answer: rag.answer,
          citedPages,
          topScore: rag.topScore,
          declinedBy: rag.declinedBy,
          latencyMs: Date.now() - start,
        });
      }

      const outOfScopeRows = rows.filter((r) => r.scope === 'out_of_scope');
      const inScopeRows = rows.filter((r) => r.scope === 'in_scope');
      const outOfScopeDeclined = outOfScopeRows.filter((r) => !r.found).length;
      const inScopeGrounded = inScopeRows.filter((r) => r.passed).length;

      const report: EvalReport = {
        documentId: doc.id,
        documentTitle: doc.title,
        runAt: new Date().toISOString(),
        outOfScopeTotal: outOfScopeRows.length,
        outOfScopeDeclined,
        inScopeTotal: inScopeRows.length,
        inScopeGrounded,
        summaryHeadline: `Correctly declined ${outOfScopeDeclined} of ${outOfScopeRows.length} out-of-scope questions`,
        rows,
      };

      res.json({ report });
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Guardrail evaluation failed.';
      res.status(500).json({ error: message });
    }
  });

  // Expose the real allowlisted Python pipeline scripts for inspection & download
  app.get('/api/pipeline/files', async (_req: Request, res: Response) => {
    try {
      const pythonDir = path.resolve(process.cwd(), 'python');
      const files: PipelineScriptFile[] = [];

      for (const entry of ALLOWED_PIPELINE_FILES) {
        const resolvedPath = path.resolve(pythonDir, entry.filename);
        if (!resolvedPath.startsWith(pythonDir + path.sep)) {
          continue;
        }
        const content = await fs.readFile(resolvedPath, 'utf-8');
        files.push({
          name: entry.filename,
          path: `python/${entry.filename}`,
          language: entry.language,
          description: entry.description,
          content,
        });
      }

      res.json({ files });
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Failed to load pipeline source files.';
      res.status(500).json({ error: message });
    }
  });

  // Multer & Express error middleware for API routes
  app.use('/api', (err: Error, _req: Request, res: Response, _next: NextFunction) => {
    if (err instanceof multer.MulterError) {
      if (err.code === 'LIMIT_FILE_SIZE') {
        res.status(400).json({ error: 'PDF file exceeds the 15 MB upload limit.' });
        return;
      }
      res.status(400).json({ error: err.message });
      return;
    }
    res.status(400).json({ error: err.message || 'Invalid API request.' });
  });

  // Mount Vite in dev or serve built assets in production
  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req: Request, res: Response) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  const PORT = 3000;
  app.listen(PORT, '0.0.0.0', () => {
    console.log(`ClauseVault server listening on http://0.0.0.0:${PORT}`);
  });
}

createApp().catch((err) => {
  console.error('Failed to start ClauseVault server:', err);
  process.exit(1);
});
