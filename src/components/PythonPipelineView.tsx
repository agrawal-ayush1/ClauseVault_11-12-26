import React, { useState } from 'react';
import { Check, Copy, Download, Terminal } from 'lucide-react';
import type { PipelineScriptFile } from '../types';

interface PythonPipelineViewProps {
  files: PipelineScriptFile[];
  isLoading: boolean;
}

export function PythonPipelineView({ files, isLoading }: PythonPipelineViewProps) {
  const [selectedName, setSelectedName] = useState<string>('ingest.py');
  const [copied, setCopied] = useState(false);

  const activeFile = files.find((f) => f.name === selectedName) ?? files[0] ?? null;

  const handleCopy = async () => {
    if (!activeFile) return;
    try {
      await navigator.clipboard.writeText(activeFile.content);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // Clipboard blocked in restricted frames
    }
  };

  const handleDownload = (file: PipelineScriptFile) => {
    const blob = new Blob([file.content], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = file.name;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="flex-1 overflow-y-auto bg-slate-50">
      <div className="max-w-6xl mx-auto px-6 py-8">
        <div className="pb-6 border-b border-slate-200 flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div>
            <div className="text-xs text-slate-500">
              Deliverables / Python Ingestion & Local Embedding Engine
            </div>
            <h1 className="mt-1 text-2xl font-semibold text-slate-900 tracking-tight">
              Python RAG Ingestion Pipeline
            </h1>
            <p className="mt-1.5 text-sm text-slate-600 max-w-2xl leading-relaxed">
              These are the live Python modules executed by the backend on every PDF upload,
              500-token sliding-window chunking pass, and local 512d vector retrieval query.
            </p>
          </div>
        </div>

        {/* Standalone CLI Quickstart */}
        <div className="mt-6 bg-white border border-slate-200 rounded-md p-5">
          <div className="flex items-center gap-2 text-xs font-semibold text-slate-700 mb-3">
            <Terminal className="w-4 h-4 text-blue-900" />
            <span>Standalone CLI Execution</span>
          </div>
          <pre className="p-4 bg-slate-900 text-slate-100 rounded text-xs font-mono overflow-x-auto leading-relaxed">
{`# 1. Ingest a PDF with 1000-token chunks, 500-token overlap, and local embeddings
python3 python/ingest.py --pdf policy.pdf --chunk-size 1000 --overlap 500 --out index.json

# 2. Query the local index and generate a strictly grounded answer
python3 python/rag_engine.py --index index.json --question "What is the parental leave policy?"

# 3. Run the automated out-of-scope guardrail benchmark
python3 python/rag_engine.py --index index.json --eval-out-of-scope`}
          </pre>
        </div>

        {/* File Switcher + Source Viewer */}
        {isLoading ? (
          <div className="mt-6 p-8 bg-white border border-slate-200 rounded-md text-sm text-slate-500">
            Loading Python pipeline source files...
          </div>
        ) : activeFile ? (
          <div className="mt-6 bg-white border border-slate-200 rounded-md overflow-hidden">
            <div className="px-4 py-3 bg-slate-50 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
              <div className="inline-flex items-center gap-1 p-0.5 bg-slate-200/70 rounded-md">
                {files.map((file) => (
                  <button
                    key={file.name}
                    type="button"
                    onClick={() => setSelectedName(file.name)}
                    className={`px-3 py-1.5 text-xs font-mono font-medium rounded transition-colors whitespace-nowrap ${
                      file.name === activeFile.name
                        ? 'bg-white text-slate-900 shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {file.path}
                  </button>
                ))}
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => void handleCopy()}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-md transition-colors whitespace-nowrap"
                >
                  {copied ? (
                    <>
                      <Check className="w-3.5 h-3.5 text-emerald-700" />
                      <span>Copied</span>
                    </>
                  ) : (
                    <>
                      <Copy className="w-3.5 h-3.5" />
                      <span>Copy</span>
                    </>
                  )}
                </button>
                <button
                  type="button"
                  onClick={() => handleDownload(activeFile)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-white bg-blue-900 hover:bg-blue-800 rounded-md transition-colors whitespace-nowrap"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>Download {activeFile.name}</span>
                </button>
              </div>
            </div>

            <div className="px-5 py-3 border-b border-slate-100 text-xs text-slate-600">
              {activeFile.description}
            </div>

            <pre className="p-5 bg-slate-950 text-slate-100 text-xs font-mono leading-relaxed overflow-x-auto max-h-[580px] overflow-y-auto">
              <code>{activeFile.content}</code>
            </pre>
          </div>
        ) : (
          <div className="mt-6 p-8 bg-white border border-slate-200 rounded-md text-sm text-slate-500">
            No pipeline files available.
          </div>
        )}
      </div>
    </div>
  );
}
