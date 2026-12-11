import React, { useMemo } from 'react';
import { BookOpen, ChevronLeft, ChevronRight, Maximize2, Minimize2 } from 'lucide-react';
import type { ChatMessage, Citation, DocumentDetail, RetrievedPassage } from '../types';

interface SourcePanelProps {
  document: DocumentDetail | null;
  activeMessage: ChatMessage | null;
  highlightedChunkId: string | null;
  highlightedQuote: string | null;
  activeTab: 'passages' | 'page';
  selectedPage: number;
  expanded: boolean;
  onChangeTab: (tab: 'passages' | 'page') => void;
  onSelectPage: (page: number) => void;
  onSelectChunk: (chunkId: string) => void;
  onToggleExpand: () => void;
}

function renderHighlightedText(text: string, quote: string | null) {
  if (!quote || quote.trim().length < 8) {
    return text;
  }

  const normalizedQuote = quote.trim();
  const lowerText = text.toLowerCase();
  const lowerQuote = normalizedQuote.toLowerCase();

  let matchIndex = lowerText.indexOf(lowerQuote);
  let matchLength = normalizedQuote.length;

  // Fallback: match the first 40-character anchor if whitespace/newlines differ slightly
  if (matchIndex === -1 && normalizedQuote.length > 32) {
    const snippet = lowerQuote.slice(0, 36).replace(/\s+/g, ' ');
    matchIndex = lowerText.indexOf(snippet);
    matchLength = Math.min(normalizedQuote.length, text.length - matchIndex);
  }

  if (matchIndex === -1) {
    return text;
  }

  const before = text.slice(0, matchIndex);
  const matched = text.slice(matchIndex, matchIndex + matchLength);
  const after = text.slice(matchIndex + matchLength);

  return (
    <>
      {before}
      <mark className="bg-amber-200/80 text-slate-950 px-0.5 rounded-xs">{matched}</mark>
      {after}
    </>
  );
}

export function SourcePanel({
  document,
  activeMessage,
  highlightedChunkId,
  highlightedQuote,
  activeTab,
  selectedPage,
  expanded,
  onChangeTab,
  onSelectPage,
  onSelectChunk,
  onToggleExpand,
}: SourcePanelProps) {
  const response = activeMessage?.response;
  const passages: RetrievedPassage[] = response?.retrievedPassages ?? [];
  const citations: Citation[] = response?.citations ?? [];

  const citedChunkMap = useMemo(() => {
    const map = new Map<string, Citation>();
    for (const c of citations) {
      map.set(c.chunkId, c);
    }
    return map;
  }, [citations]);

  const currentPageContent = useMemo(() => {
    if (!document) return null;
    return document.pages.find((p) => p.page === selectedPage) ?? document.pages[0] ?? null;
  }, [document, selectedPage]);

  const totalPages = document?.pages.length ?? 0;

  return (
    <aside
      className={`w-full shrink-0 bg-white border-t lg:border-t-0 lg:border-l border-slate-200 flex flex-col lg:h-full overflow-hidden transition-all ${
        expanded ? 'lg:w-[620px]' : 'lg:w-[430px]'
      }`}
    >
      {/* Panel Header */}
      <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between gap-3 shrink-0">
        <div className="min-w-0">
          <h2 className="text-sm font-semibold text-slate-900 truncate">
            Expanded Source Panel
          </h2>
          <p className="text-xs text-slate-500 truncate">
            {response
              ? `${passages.length} passages retrieved locally · ${citations.length} cited`
              : 'Select or send a query to inspect retrieved source chunks'}
          </p>
        </div>

        <button
          type="button"
          onClick={onToggleExpand}
          title={expanded ? 'Restore standard panel width' : 'Expand source panel wider'}
          className="hidden lg:inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium text-slate-600 hover:text-slate-900 border border-slate-200 hover:border-slate-300 rounded-md transition-colors whitespace-nowrap shrink-0"
        >
          {expanded ? <Minimize2 className="w-3.5 h-3.5" /> : <Maximize2 className="w-3.5 h-3.5" />}
          <span>{expanded ? 'Standard' : 'Expand'}</span>
        </button>
      </div>

      {/* Mode Switcher (Interactive segmented control — real buttons) */}
      <div className="px-5 py-2.5 bg-slate-50/70 border-b border-slate-200 flex items-center justify-between gap-3 shrink-0">
        <div className="inline-flex items-center gap-1 p-0.5 bg-slate-200/70 rounded-md">
          <button
            type="button"
            onClick={() => onChangeTab('passages')}
            className={`px-3 py-1 text-xs font-medium rounded transition-colors whitespace-nowrap ${
              activeTab === 'passages'
                ? 'bg-white text-slate-900 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Retrieved Passages ({passages.length})
          </button>
          <button
            type="button"
            onClick={() => onChangeTab('page')}
            className={`px-3 py-1 text-xs font-medium rounded transition-colors whitespace-nowrap ${
              activeTab === 'page'
                ? 'bg-white text-slate-900 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Full Source Page
          </button>
        </div>

        {activeTab === 'page' && totalPages > 0 && (
          <div className="flex items-center gap-1.5 text-xs font-mono tabular-nums text-slate-700">
            <button
              type="button"
              disabled={selectedPage <= 1}
              onClick={() => onSelectPage(Math.max(1, selectedPage - 1))}
              aria-label="Previous page"
              className="p-1 rounded border border-slate-200 bg-white hover:bg-slate-50 disabled:opacity-40"
            >
              <ChevronLeft className="w-3.5 h-3.5" />
            </button>
            <span className="px-1">
              Pg {selectedPage} / {totalPages}
            </span>
            <button
              type="button"
              disabled={selectedPage >= totalPages}
              onClick={() => onSelectPage(Math.min(totalPages, selectedPage + 1))}
              aria-label="Next page"
              className="p-1 rounded border border-slate-200 bg-white hover:bg-slate-50 disabled:opacity-40"
            >
              <ChevronRight className="w-3.5 h-3.5" />
            </button>
          </div>
        )}
      </div>

      {/* Body */}
      <div className="flex-1 overflow-y-auto p-5">
        {activeTab === 'passages' ? (
          passages.length === 0 ? (
            <div className="py-12 text-center">
              <BookOpen className="w-6 h-6 text-slate-400 mx-auto mb-3" />
              <h3 className="text-sm font-medium text-slate-900">
                No retrieved passages selected yet
              </h3>
              <p className="mt-1.5 text-xs text-slate-500 max-w-xs mx-auto leading-relaxed">
                Ask a question in the chatbox to view the top locally embedded chunks, cosine
                similarity scores, token overlap windows, and highlighted quotes.
              </p>
              {document && (
                <button
                  type="button"
                  onClick={() => {
                    onSelectPage(1);
                    onChangeTab('page');
                  }}
                  className="mt-4 px-3.5 py-2 text-xs font-medium text-blue-900 bg-blue-50 hover:bg-blue-100 rounded-md transition-colors"
                >
                  Browse Full Document Pages
                </button>
              )}
            </div>
          ) : (
            <div className="space-y-4">
              {passages.map((passage, rank) => {
                const matchedCitation = citedChunkMap.get(passage.chunk_id);
                const isHighlighted = highlightedChunkId === passage.chunk_id;
                const quoteToHighlight = isHighlighted
                  ? highlightedQuote ?? matchedCitation?.quote ?? null
                  : matchedCitation?.quote ?? null;

                const pagesLabel =
                  passage.page_numbers.length === 1
                    ? `Page ${passage.page_numbers[0]}`
                    : `Pages ${passage.page_start}–${passage.page_end}`;

                return (
                  <article
                    key={passage.chunk_id}
                    onClick={() => onSelectChunk(passage.chunk_id)}
                    className={`rounded-md border p-4 transition-colors cursor-pointer ${
                      isHighlighted
                        ? 'border-blue-900 bg-blue-50/20'
                        : matchedCitation
                          ? 'border-emerald-700/40 bg-emerald-50/15'
                          : 'border-slate-200 bg-white hover:border-slate-300'
                    }`}
                  >
                    {/* Header metadata line (clean unboxed text with · separators) */}
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs font-mono tabular-nums">
                          <span className="font-semibold text-slate-900">
                            #{rank + 1} · {pagesLabel}
                          </span>
                          <span className="text-slate-400" aria-hidden="true">
                            ·
                          </span>
                          <span className="text-slate-600">{passage.chunk_id}</span>
                          {matchedCitation && (
                            <>
                              <span className="text-slate-400" aria-hidden="true">
                                ·
                              </span>
                              <span className="font-semibold text-emerald-800">Cited in answer</span>
                            </>
                          )}
                        </div>
                        <div className="mt-1 text-xs font-medium text-slate-700">
                          {passage.section_heading}
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onSelectPage(passage.page_start);
                          onChangeTab('page');
                        }}
                        className="text-xs font-medium text-blue-900 hover:underline whitespace-nowrap shrink-0"
                      >
                        Open Page {passage.page_start}
                      </button>
                    </div>

                    {/* Quantitative Retrieval Telemetry (Real Python values, tabular numerals) */}
                    <div className="mt-2.5 pt-2.5 border-t border-slate-100 grid grid-cols-3 gap-2 text-[11px] font-mono tabular-nums text-slate-500">
                      <div>
                        <div className="text-slate-400">Hybrid Score</div>
                        <div className="text-slate-900 font-medium">
                          {passage.score.toFixed(3)}
                        </div>
                      </div>
                      <div>
                        <div className="text-slate-400">Cosine / BM25</div>
                        <div className="text-slate-900 font-medium">
                          {passage.cosine_similarity.toFixed(2)} / {passage.bm25_score.toFixed(2)}
                        </div>
                      </div>
                      <div>
                        <div className="text-slate-400">Token Span</div>
                        <div className="text-slate-900 font-medium">
                          {passage.token_start}–{passage.token_end}
                          {passage.overlap_tokens_with_prev > 0
                            ? ` (+${passage.overlap_tokens_with_prev})`
                            : ''}
                        </div>
                      </div>
                    </div>

                    {/* Matched Terms */}
                    {passage.matched_terms.length > 0 && (
                      <div className="mt-2 text-[11px] text-slate-500">
                        Matched terms:{' '}
                        <span className="font-mono text-slate-700">
                          {passage.matched_terms.slice(0, 8).join(', ')}
                        </span>
                      </div>
                    )}

                    {/* Verbatim Passage Text */}
                    <div className="mt-3 pt-3 border-t border-slate-100 text-xs text-slate-700 leading-relaxed whitespace-pre-wrap font-sans max-h-72 overflow-y-auto">
                      {renderHighlightedText(passage.text, quoteToHighlight)}
                    </div>
                  </article>
                );
              })}
            </div>
          )
        ) : currentPageContent ? (
          <div>
            <div className="flex items-center justify-between gap-2 pb-3 mb-4 border-b border-slate-200">
              <div className="text-xs font-mono tabular-nums text-slate-700 font-semibold">
                Page {currentPageContent.page} of {totalPages}
              </div>
              <div className="text-xs text-slate-500 truncate">{document?.filename}</div>
            </div>
            <div className="text-xs sm:text-[13px] text-slate-800 leading-relaxed whitespace-pre-wrap">
              {renderHighlightedText(currentPageContent.text, highlightedQuote)}
            </div>
          </div>
        ) : (
          <p className="text-xs text-slate-500">No page content available.</p>
        )}
      </div>
    </aside>
  );
}
