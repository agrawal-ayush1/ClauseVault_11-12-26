import React, { useMemo, useState } from 'react';
import { ChevronDown, ChevronRight, Search } from 'lucide-react';
import type { DocumentDetail } from '../types';

interface ChunkIndexViewProps {
  document: DocumentDetail | null;
}

export function ChunkIndexView({ document }: ChunkIndexViewProps) {
  const [searchTerm, setSearchTerm] = useState('');
  const [pageFilter, setPageFilter] = useState<string>('all');
  const [expandedChunkId, setExpandedChunkId] = useState<string | null>(null);

  const filteredChunks = useMemo(() => {
    if (!document) return [];
    const q = searchTerm.trim().toLowerCase();
    return document.chunks.filter((chunk) => {
      const matchesPage =
        pageFilter === 'all' || chunk.page_numbers.includes(Number(pageFilter));
      const matchesText =
        !q ||
        chunk.text.toLowerCase().includes(q) ||
        chunk.section_heading.toLowerCase().includes(q) ||
        chunk.chunk_id.toLowerCase().includes(q);
      return matchesPage && matchesText;
    });
  }, [document, searchTerm, pageFilter]);

  if (!document) {
    return (
      <div className="p-8 text-sm text-slate-600">Select or upload a document to inspect chunks.</div>
    );
  }

  return (
    <div className="flex-1 overflow-y-auto bg-slate-50">
      <div className="max-w-6xl mx-auto px-6 py-8">
        <div className="pb-6 border-b border-slate-200">
          <div className="text-xs text-slate-500">
            <span>{document.title}</span>
            <span className="mx-2" aria-hidden="true">
              /
            </span>
            <span>Local Embedding & Overlap Index</span>
          </div>
          <h1 className="mt-1 text-2xl font-semibold text-slate-900 tracking-tight">
            Indexed Chunks & 500-Token Sliding Overlap
          </h1>
          <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs font-mono tabular-nums text-slate-600">
            <span>{document.pageCount} pages parsed</span>
            <span aria-hidden="true">·</span>
            <span>{document.totalTokens.toLocaleString()} total tokens</span>
            <span aria-hidden="true">·</span>
            <span>{document.chunkCount} chunks</span>
            <span aria-hidden="true">·</span>
            <span>Chunk size: {document.chunkSizeTokens} tok</span>
            <span aria-hidden="true">·</span>
            <span className="text-blue-900 font-medium">
              Configured overlap: {document.overlapTokens} tok
            </span>
            <span aria-hidden="true">·</span>
            <span>
              Backend: {document.embeddingBackend} ({document.embeddingDim}d)
            </span>
            <span aria-hidden="true">·</span>
            <span>Indexed in {document.ingestDurationMs} ms</span>
          </div>
        </div>

        {/* Search and Page Filter Bar */}
        <div className="mt-6 flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
          <div className="relative flex-1 max-w-md">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Filter chunks by clause, heading, or keyword..."
              className="w-full pl-9 pr-3.5 py-2 text-sm bg-white border border-slate-300 rounded-md focus:outline-none focus:border-blue-900"
            />
          </div>

          <div className="flex items-center gap-2 text-xs">
            <label htmlFor="chunk-page-filter" className="text-slate-600 font-medium">
              Page filter
            </label>
            <select
              id="chunk-page-filter"
              value={pageFilter}
              onChange={(e) => setPageFilter(e.target.value)}
              className="px-3 py-2 text-xs font-mono bg-white border border-slate-300 rounded-md focus:outline-none focus:border-blue-900"
            >
              <option value="all">All pages (1–{document.pageCount})</option>
              {document.pages.map((p) => (
                <option key={p.page} value={String(p.page)}>
                  Page {p.page}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* High-Density Chunk Data Grid */}
        <div className="mt-5 bg-white border border-slate-200 rounded-md overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
                  <th className="py-3 px-4 w-28">Chunk ID</th>
                  <th className="py-3 px-4 w-28">Pages</th>
                  <th className="py-3 px-4">Section Heading</th>
                  <th className="py-3 px-4 text-right w-36">Token Span</th>
                  <th className="py-3 px-4 text-right w-32">Prev Overlap</th>
                  <th className="py-3 px-4 text-right w-28">Vector Norm</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 text-sm">
                {filteredChunks.map((chunk) => {
                  const isOpen = expandedChunkId === chunk.chunk_id;
                  const pagesLabel =
                    chunk.page_numbers.length === 1
                      ? `Pg ${chunk.page_numbers[0]}`
                      : `Pg ${chunk.page_start}–${chunk.page_end}`;

                  return (
                    <React.Fragment key={chunk.chunk_id}>
                      <tr
                        onClick={() =>
                          setExpandedChunkId(isOpen ? null : chunk.chunk_id)
                        }
                        className="hover:bg-slate-50 cursor-pointer transition-colors"
                      >
                        <td className="py-3 px-4 font-mono text-xs font-medium text-blue-900 whitespace-nowrap">
                          <span className="inline-flex items-center gap-1.5">
                            {isOpen ? (
                              <ChevronDown className="w-3.5 h-3.5 text-slate-500" />
                            ) : (
                              <ChevronRight className="w-3.5 h-3.5 text-slate-500" />
                            )}
                            {chunk.chunk_id}
                          </span>
                        </td>
                        <td className="py-3 px-4 font-mono text-xs tabular-nums text-slate-700 whitespace-nowrap">
                          {pagesLabel}
                        </td>
                        <td className="py-3 px-4 text-xs text-slate-800 font-medium">
                          {chunk.section_heading}
                        </td>
                        <td className="py-3 px-4 text-right font-mono text-xs tabular-nums text-slate-700 whitespace-nowrap">
                          {chunk.token_start}–{chunk.token_end} ({chunk.token_count})
                        </td>
                        <td className="py-3 px-4 text-right font-mono text-xs tabular-nums whitespace-nowrap">
                          {chunk.overlap_tokens_with_prev > 0 ? (
                            <span className="text-emerald-800 font-medium">
                              {chunk.overlap_tokens_with_prev} tok
                            </span>
                          ) : (
                            <span className="text-slate-400">Initial</span>
                          )}
                        </td>
                        <td className="py-3 px-4 text-right font-mono text-xs tabular-nums text-slate-600 whitespace-nowrap">
                          {chunk.embedding_norm.toFixed(4)}
                        </td>
                      </tr>

                      {isOpen && (
                        <tr className="bg-slate-50/70">
                          <td colSpan={6} className="p-5">
                            <div className="space-y-3">
                              {chunk.embedding_preview && (
                                <div className="text-xs font-mono text-slate-500">
                                  Local {chunk.embedding_dim}d vector preview:{' '}
                                  <span className="text-slate-700">
                                    [
                                    {chunk.embedding_preview
                                      .map((n) => n.toFixed(4))
                                      .join(', ')}
                                    , ...]
                                  </span>
                                </div>
                              )}
                              <div className="p-4 bg-white border border-slate-200 rounded text-xs text-slate-800 leading-relaxed whitespace-pre-wrap max-h-80 overflow-y-auto">
                                {chunk.text}
                              </div>
                            </div>
                          </td>
                        </tr>
                      )}
                    </React.Fragment>
                  );
                })}
                {filteredChunks.length === 0 && (
                  <tr>
                    <td colSpan={6} className="py-8 px-4 text-center text-sm text-slate-500">
                      No chunks match your search filter.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
}
