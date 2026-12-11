import React, { useRef, useState } from 'react';
import { FileText, RefreshCw, SlidersHorizontal, Trash2, Upload } from 'lucide-react';
import type { DocumentSummary } from '../types';

interface DocumentSidebarProps {
  documents: DocumentSummary[];
  activeDocId: string;
  onSelectDocument: (id: string) => void;
  onUploadFile: (file: File, chunkSize: number, overlap: number) => Promise<void>;
  onDeleteDocument: (id: string) => Promise<void>;
  onReindexDocument: (id: string, chunkSize: number, overlap: number) => Promise<void>;
  chunkSize: number;
  overlap: number;
  topK: number;
  onChangeChunkSize: (val: number) => void;
  onChangeOverlap: (val: number) => void;
  onChangeTopK: (val: number) => void;
  isUploading: boolean;
  isReindexing: boolean;
}

export function DocumentSidebar({
  documents,
  activeDocId,
  onSelectDocument,
  onUploadFile,
  onDeleteDocument,
  onReindexDocument,
  chunkSize,
  overlap,
  topK,
  onChangeChunkSize,
  onChangeOverlap,
  onChangeTopK,
  isUploading,
  isReindexing,
}: DocumentSidebarProps) {
  const [isDragging, setIsDragging] = useState(false);
  const [configOpen, setConfigOpen] = useState(false);
  const dropInputRef = useRef<HTMLInputElement>(null);

  const activeDoc = documents.find((d) => d.id === activeDocId);

  const handleFiles = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    const file = files[0];
    await onUploadFile(file, chunkSize, overlap);
  };

  const handleDrop = async (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragging(false);
    await handleFiles(e.dataTransfer.files);
  };

  const configDirty =
    activeDoc &&
    (activeDoc.chunkSizeTokens !== chunkSize || activeDoc.overlapTokens !== overlap);

  return (
    <aside className="w-full lg:w-[276px] shrink-0 bg-white border-b lg:border-b-0 lg:border-r border-slate-200 flex flex-col lg:h-full overflow-hidden">
      {/* PDF Dropzone */}
      <div className="p-4 border-b border-slate-200">
        <div
          onDragOver={(e) => {
            e.preventDefault();
            setIsDragging(true);
          }}
          onDragLeave={() => setIsDragging(false)}
          onDrop={handleDrop}
          onClick={() => dropInputRef.current?.click()}
          role="button"
          tabIndex={0}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              dropInputRef.current?.click();
            }
          }}
          className={`rounded-md border border-dashed p-4 text-left cursor-pointer transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-900 ${
            isDragging
              ? 'border-blue-900 bg-blue-50/50'
              : 'border-slate-300 bg-slate-50/70 hover:border-slate-400 hover:bg-slate-50'
          }`}
        >
          <input
            ref={dropInputRef}
            type="file"
            accept=".pdf,application/pdf"
            className="hidden"
            onChange={(e) => {
              void handleFiles(e.target.files);
              e.target.value = '';
            }}
          />
          <div className="flex items-center gap-2.5 text-sm font-medium text-slate-900">
            <Upload className="w-4 h-4 text-blue-900 shrink-0" />
            <span>{isUploading ? 'Parsing & indexing PDF...' : 'Drop policy or contract PDF'}</span>
          </div>
          <p className="mt-1.5 text-xs text-slate-500 leading-relaxed">
            Parsed page-by-page, chunked with {overlap}-token overlap, and embedded locally. Max 15 MB.
          </p>
        </div>
      </div>

      {/* Document Library */}
      <div className="flex-1 overflow-y-auto p-4">
        <div className="flex items-center justify-between mb-3">
          <h2 className="text-xs font-semibold text-slate-500 tracking-wide">
            Indexed Documents
          </h2>
          <span className="text-xs font-mono tabular-nums text-slate-400">
            {documents.length}
          </span>
        </div>

        <div className="space-y-1.5">
          {documents.map((doc) => {
            const isActive = doc.id === activeDocId;
            return (
              <div
                key={doc.id}
                className={`group rounded-md border transition-colors ${
                  isActive
                    ? 'border-blue-900/30 bg-blue-50/40'
                    : 'border-transparent hover:border-slate-200 hover:bg-slate-50'
                }`}
              >
                <div className="flex items-start justify-between gap-2 p-2.5">
                  <button
                    type="button"
                    onClick={() => onSelectDocument(doc.id)}
                    className="flex-1 text-left min-w-0 focus-visible:outline-2 focus-visible:outline-blue-900 rounded"
                  >
                    <div className="flex items-center gap-2">
                      <FileText
                        className={`w-3.5 h-3.5 shrink-0 ${
                          isActive ? 'text-blue-900' : 'text-slate-400'
                        }`}
                      />
                      <span
                        className={`text-sm font-medium truncate ${
                          isActive ? 'text-blue-950' : 'text-slate-800'
                        }`}
                      >
                        {doc.title}
                      </span>
                    </div>
                    <div className="mt-1 pl-5.5 flex items-center gap-1.5 text-xs text-slate-500 tabular-nums">
                      <span>{doc.category}</span>
                      <span aria-hidden="true">·</span>
                      <span>{doc.pageCount} pg</span>
                      <span aria-hidden="true">·</span>
                      <span>{doc.chunkCount} chunks</span>
                    </div>
                  </button>

                  {!doc.isSample && (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        void onDeleteDocument(doc.id);
                      }}
                      title="Remove uploaded document"
                      aria-label={`Remove ${doc.title}`}
                      className="p-1 text-slate-400 hover:text-red-700 rounded transition-colors shrink-0"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Chunking & Local Retrieval Parameters */}
      <div className="border-t border-slate-200 bg-slate-50/70 p-4">
        <button
          type="button"
          onClick={() => setConfigOpen((prev) => !prev)}
          className="w-full flex items-center justify-between text-xs font-semibold text-slate-700 hover:text-slate-900 py-1 focus-visible:outline-2 focus-visible:outline-blue-900 rounded"
        >
          <span className="flex items-center gap-2">
            <SlidersHorizontal className="w-3.5 h-3.5 text-slate-500" />
            <span>Ingestion & Retrieval Settings</span>
          </span>
          <span className="font-mono text-slate-400">{configOpen ? 'Hide' : 'Edit'}</span>
        </button>

        {!configOpen && activeDoc && (
          <div className="mt-2 space-y-1 text-xs text-slate-500 font-mono tabular-nums">
            <div className="flex justify-between">
              <span>Chunk / Overlap</span>
              <span className="text-slate-700">
                {activeDoc.chunkSizeTokens} / {activeDoc.overlapTokens} tok
              </span>
            </div>
            <div className="flex justify-between">
              <span>Local Vectors</span>
              <span className="text-slate-700">{activeDoc.embeddingDim}d hybrid</span>
            </div>
            <div className="flex justify-between">
              <span>Top-K Passages</span>
              <span className="text-slate-700">Top {topK}</span>
            </div>
          </div>
        )}

        {configOpen && (
          <div className="mt-3 space-y-3 text-xs">
            <div>
              <div className="flex justify-between mb-1">
                <label htmlFor="chunk-size-input" className="text-slate-600 font-medium">
                  Chunk Size (tokens)
                </label>
                <span className="font-mono tabular-nums text-slate-900">{chunkSize}</span>
              </div>
              <input
                id="chunk-size-input"
                type="range"
                min={600}
                max={1600}
                step={50}
                value={chunkSize}
                onChange={(e) => {
                  const next = Number(e.target.value);
                  onChangeChunkSize(next);
                  if (overlap >= next - 100) {
                    onChangeOverlap(Math.max(100, next - 150));
                  }
                }}
                className="w-full accent-blue-900"
              />
            </div>

            <div>
              <div className="flex justify-between mb-1">
                <label htmlFor="overlap-input" className="text-slate-600 font-medium">
                  Sliding Overlap (tokens)
                </label>
                <span className="font-mono tabular-nums text-slate-900">{overlap}</span>
              </div>
              <input
                id="overlap-input"
                type="range"
                min={100}
                max={Math.max(500, chunkSize - 150)}
                step={50}
                value={overlap}
                onChange={(e) => onChangeOverlap(Number(e.target.value))}
                className="w-full accent-blue-900"
              />
            </div>

            <div>
              <div className="flex justify-between mb-1">
                <label htmlFor="topk-input" className="text-slate-600 font-medium">
                  Retrieved Passages (Top-K)
                </label>
                <span className="font-mono tabular-nums text-slate-900">{topK}</span>
              </div>
              <input
                id="topk-input"
                type="range"
                min={2}
                max={6}
                step={1}
                value={topK}
                onChange={(e) => onChangeTopK(Number(e.target.value))}
                className="w-full accent-blue-900"
              />
            </div>

            {activeDoc && (
              <button
                type="button"
                disabled={isReindexing || !configDirty}
                onClick={() => void onReindexDocument(activeDoc.id, chunkSize, overlap)}
                className="w-full flex items-center justify-center gap-2 py-2 px-3 rounded-md text-xs font-medium bg-blue-900 text-white hover:bg-blue-800 disabled:bg-slate-200 disabled:text-slate-500 transition-colors"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${isReindexing ? 'animate-spin' : ''}`} />
                <span>
                  {isReindexing
                    ? 'Re-indexing via Python...'
                    : configDirty
                      ? 'Re-index Document'
                      : 'Index Up to Date'}
                </span>
              </button>
            )}
          </div>
        )}
      </div>
    </aside>
  );
}
