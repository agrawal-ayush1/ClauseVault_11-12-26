import { spawn } from 'node:child_process';
import path from 'node:path';
import type { PageContent, RetrievedPassage } from '../src/types.ts';

const PYTHON_SCRIPT_PATH = path.resolve(process.cwd(), 'python', 'ingest.py');

export interface PythonIndexChunk {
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
  tf: Record<string, number>;
  embedding: number[];
  embedding_dim: number;
  embedding_norm: number;
}

export interface PythonVectorIndex {
  embedding_backend: string;
  embedding_dim: number;
  chunk_size_tokens: number;
  overlap_tokens: number;
  page_count: number;
  chunk_count: number;
  avgdl: number;
  idf: Record<string, number>;
  chunks: PythonIndexChunk[];
}

export interface PythonQueryResult {
  query_terms: string[];
  results: RetrievedPassage[];
}

function runPythonJson<T>(mode: 'ingest-json' | 'query-json', payload: unknown, timeoutMs = 20000): Promise<T> {
  return new Promise((resolve, reject) => {
    const proc = spawn('python3', [PYTHON_SCRIPT_PATH, '--mode', mode], {
      shell: false,
      stdio: ['pipe', 'pipe', 'pipe'],
    });

    let stdout = '';
    let stderr = '';
    let settled = false;

    const timer = setTimeout(() => {
      if (!settled) {
        settled = true;
        proc.kill('SIGKILL');
        reject(new Error(`Python ${mode} timed out after ${timeoutMs}ms`));
      }
    }, timeoutMs);

    proc.stdout.on('data', (chunk: Buffer) => {
      stdout += chunk.toString('utf-8');
    });

    proc.stderr.on('data', (chunk: Buffer) => {
      stderr += chunk.toString('utf-8');
    });

    proc.on('error', (err) => {
      if (!settled) {
        settled = true;
        clearTimeout(timer);
        reject(new Error(`Failed to execute python3: ${err.message}`));
      }
    });

    proc.on('close', (code) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);

      if (code !== 0) {
        reject(new Error(`Python ${mode} exited with code ${code}: ${stderr.trim() || 'Unknown error'}`));
        return;
      }
      try {
        resolve(JSON.parse(stdout) as T);
      } catch (parseErr) {
        reject(new Error(`Failed to parse Python output: ${(parseErr as Error).message}`));
      }
    });

    proc.stdin.write(JSON.stringify(payload));
    proc.stdin.end();
  });
}

export async function runPythonIngest(
  pages: PageContent[],
  chunkSize: number,
  overlap: number,
): Promise<PythonVectorIndex> {
  return runPythonJson<PythonVectorIndex>('ingest-json', {
    pages,
    chunkSize,
    overlap,
  });
}

export async function runPythonQuery(
  index: PythonVectorIndex,
  question: string,
  topK: number,
): Promise<PythonQueryResult> {
  return runPythonJson<PythonQueryResult>('query-json', {
    index,
    question,
    topK,
  });
}
