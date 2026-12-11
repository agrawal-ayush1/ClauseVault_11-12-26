import React, { useEffect, useMemo, useRef } from 'react';
import { BookOpen, ChevronLeft, ChevronRight, Maximize2, Minimize2 } from 'lucide-react';
import type { ChatMessage, Citation, DocumentDetail, RetrievedPassage } from '../types';

interface SourcePanelProps {
  document: DocumentDetail | null;
  activeMessage: ChatMessage | null;
  highlightedChunkId: string | null;
  highlightedQuote: string | null;
  inspectNonce: number;
  activeTab: 'passages' | 'page';
  selectedPage: number;
  expanded: boolean;
  onChangeTab: (tab: 'passages' | 'page') => void;
  onSelectPage: (page: number) => void;
  onSelectChunk: (chunkId: string) => void;
  onToggleExpand: () => void;
}

function normalizeChar(ch: string): string {
  if (ch === '\u2018' || ch === '\u2019' || ch === '\u2032') return "'";
  if (ch === '\u201C' || ch === '\u201D' || ch === '\u2033') return '"';
  if (ch === '\u2013' || ch === '\u2014' || ch === '\u2212') return '-';
  if (ch === '\u00A0') return ' ';
  return ch.toLowerCase();
}

function buildNormalizedMap(text: string): { norm: string; map: number[] } {
  const chars: string[] = [];
  const map: number[] = [];
  let prevWasSpace = false;

  for (let i = 0; i < text.length; i++) {
    const c = normalizeChar(text[i]);
    if (/\s/.test(c)) {
      if (!prevWasSpace && chars.length > 0) {
        chars.push(' ');
        map.push(i);
        prevWasSpace = true;
      }
    } else {
      chars.push(c);
      map.push(i);
      prevWasSpace = false;
    }
  }

  return { norm: chars.join(''), map };
}

function normalizeQueryString(str: string): string {
  let out = '';
  for (let i = 0; i < str.length; i++) {
    out += normalizeChar(str[i]);
  }
  return out
    .replace(/^["'\u201C\u201D\s\-•]+/, '')
    .replace(/["'\u201C\u201D\s]+$/, '')
    .replace(/\s+/g, ' ')
    .trim();
}

function findQuoteSpan(text: string, quote: string | null): { start: number; end: number } | null {
  if (!quote) return null;
  const cleanQuote = normalizeQueryString(quote);
  if (cleanQuote.length < 6) return null;

  const { norm, map } = buildNormalizedMap(text);
  if (!norm) return null;

  const toOriginalSpan = (normStart: number, normLen: number) => {
    const clampedEndIdx = Math.min(map.length - 1, normStart + normLen - 1);
    const origStart = map[normStart];
    const origEnd = map[clampedEndIdx] + 1;
    return { start: origStart, end: Math.min(text.length, origEnd) };
  };

  // 1. Exact whitespace- and punctuation-normalized match
  const exactIdx = norm.indexOf(cleanQuote);
  if (exactIdx !== -1) {
    return toOriginalSpan(exactIdx, cleanQuote.length);
  }

  // 2. If quote contains ellipses ("..." or "…"), match the longest segment
  if (cleanQuote.includes('...') || cleanQuote.includes('…')) {
    const segments = cleanQuote
      .split(/\.{3}|…/)
      .map((s) => s.trim())
      .filter((s) => s.length >= 12)
      .sort((a, b) => b.length - a.length);
    for (const seg of segments) {
      const idx = norm.indexOf(seg);
      if (idx !== -1) {
        return toOriginalSpan(idx, seg.length);
      }
    }
  }

  // 3. Sliding word-window match (handles PDF line breaks, page markers, or minor punctuation differences)
  const quoteWords = cleanQuote
    .replace(/[^a-z0-9\s]/g, ' ')
    .split(/\s+/)
    .filter((w) => w.length > 0);

  if (quoteWords.length >= 3) {
    const alphaChars: string[] = [];
    const alphaMap: number[] = [];
    let prevSpace = false;
    for (let i = 0; i < text.length; i++) {
      const c = normalizeChar(text[i]);
      if (/[a-z0-9]/.test(c)) {
        alphaChars.push(c);
        alphaMap.push(i);
        prevSpace = false;
      } else if (!prevSpace && alphaChars.length > 0) {
        alphaChars.push(' ');
        alphaMap.push(i);
        prevSpace = true;
      }
    }
    const alphaNorm = alphaChars.join('');

    const fullAlphaQuote = quoteWords.join(' ');
    const fullAlphaIdx = alphaNorm.indexOf(fullAlphaQuote);
    if (fullAlphaIdx !== -1) {
      const start = alphaMap[fullAlphaIdx];
      const end =
        alphaMap[Math.min(alphaMap.length - 1, fullAlphaIdx + fullAlphaQuote.length - 1)] + 1;
      return { start, end: Math.min(text.length, end) };
    }

    const minWindow = Math.min(4, quoteWords.length);
    for (let win = Math.min(10, quoteWords.length); win >= minWindow; win--) {
      for (let offset = 0; offset <= quoteWords.length - win; offset++) {
        const phrase = quoteWords.slice(offset, offset + win).join(' ');
        if (phrase.length < 14) continue;
        const foundIdx = alphaNorm.indexOf(phrase);
        if (foundIdx !== -1) {
          let spanStart = alphaMap[foundIdx];
          let spanEnd =
            alphaMap[Math.min(alphaMap.length - 1, foundIdx + phrase.length - 1)] + 1;

          const prevNewline = text.lastIndexOf('\n', spanStart - 1) + 1;
          const prevPeriod = text.lastIndexOf('. ', spanStart - 1);
          const sentenceStart = Math.max(prevNewline, prevPeriod !== -1 ? prevPeriod + 2 : 0);
          if (spanStart - sentenceStart <= 160) {
            spanStart = sentenceStart;
          }
          const nextPeriod = text.indexOf('.', spanEnd);
          const nextNewline = text.indexOf('\n', spanEnd);
          const candidateEnd =
            nextPeriod !== -1 && (nextNewline === -1 || nextPeriod < nextNewline)
              ? nextPeriod + 1
              : nextNewline !== -1
                ? nextNewline
                : spanEnd;
          if (candidateEnd > spanEnd && candidateEnd - spanEnd <= 220) {
            spanEnd = candidateEnd;
          }

          return { start: spanStart, end: Math.min(text.length, spanEnd) };
        }
      }
    }
  }

  return null;
}

function renderHighlightedText(
  text: string,
  quote: string | null,
  markRef?: React.RefObject<HTMLElement | null>,
) {
  const span = findQuoteSpan(text, quote);
  if (!span) {
    return text;
  }

  const before = text.slice(0, span.start);
  const matched = text.slice(span.start, span.end);
  const after = text.slice(span.end);

  return (
    <>
      {before}
      <mark
        ref={markRef}
        className="bg-amber-300/90 text-slate-950 font-medium px-1 py-0.5 rounded-xs ring-1 ring-amber-400/80"
      >
        {matched}
      </mark>
      {after}
    </>
  );
}

export function SourcePanel({
  document,
  activeMessage,
  highlightedChunkId,
  highlightedQuote,
  inspectNonce,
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

  const panelScrollRef = useRef<HTMLDivElement>(null);
  const chunkArticleRefs = useRef<Record<string, HTMLElement | null>>({});
  const chunkTextRefs = useRef<Record<string, HTMLDivElement | null>>({});
  const activeMarkRef = useRef<HTMLElement | null>(null);
  const pageMarkRef = useRef<HTMLElement | null>(null);

  const citedChunkMap = useMemo(() => {
    const map = new Map<string, Citation>();
    for (const c of citations) {
      if (!map.has(c.chunkId)) {
        map.set(c.chunkId, c);
      }
    }
    return map;
  }, [citations]);

  const currentPageContent = useMemo(() => {
    if (!document) return null;
    return document.pages.find((p) => p.page === selectedPage) ?? document.pages[0] ?? null;
  }, [document, selectedPage]);

  const totalPages = document?.pages.length ?? 0;

  useEffect(() => {
    if (inspectNonce === 0) return;

    const raf = requestAnimationFrame(() => {
      if (activeTab === 'passages' && highlightedChunkId) {
        const articleEl = chunkArticleRefs.current[highlightedChunkId];
        const panelEl = panelScrollRef.current;

        if (articleEl) {
          if (panelEl && panelEl.scrollHeight > panelEl.clientHeight) {
            const panelRect = panelEl.getBoundingClientRect();
            const articleRect = articleEl.getBoundingClientRect();
            const targetTop = panelEl.scrollTop + (articleRect.top - panelRect.top) - 16;
            panelEl.scrollTo({ top: Math.max(0, targetTop), behavior: 'smooth' });
          } else {
            articleEl.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
          }
        }

        const textContainer = chunkTextRefs.current[highlightedChunkId];
        const markEl = activeMarkRef.current;
        if (textContainer && markEl) {
          const containerRect = textContainer.getBoundingClientRect();
          const markRect = markEl.getBoundingClientRect();
          const desiredTop =
            textContainer.scrollTop +
            (markRect.top - containerRect.top) -
            textContainer.clientHeight / 2 +
            markRect.height / 2;
          textContainer.scrollTo({ top: Math.max(0, desiredTop), behavior: 'smooth' });
        }
      } else if (activeTab === 'page') {
        const panelEl = panelScrollRef.current;
        const markEl = pageMarkRef.current;
        if (panelEl && markEl) {
          const panelRect = panelEl.getBoundingClientRect();
          const markRect = markEl.getBoundingClientRect();
          const desiredTop =
            panelEl.scrollTop + (markRect.top - panelRect.top) - panelEl.clientHeight / 3;
          panelEl.scrollTo({ top: Math.max(0, desiredTop), behavior: 'smooth' });
        }
      }
    });

    return () => cancelAnimationFrame(raf);
  }, [highlightedChunkId, highlightedQuote, inspectNonce, activeTab, selectedPage]);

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
      <div ref={panelScrollRef} className="flex-1 overflow-y-auto p-5">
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
                    ref={(el) => {
                      chunkArticleRefs.current[passage.chunk_id] = el;
                    }}
                    onClick={() => onSelectChunk(passage.chunk_id)}
                    className={`rounded-md border p-4 transition-all cursor-pointer ${
                      isHighlighted
                        ? 'border-blue-900 ring-2 ring-blue-900/20 bg-blue-50/25'
                        : matchedCitation
                          ? 'border-emerald-700/40 bg-emerald-50/15 hover:border-emerald-700/60'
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
                          {isHighlighted && quoteToHighlight ? (
                            <>
                              <span className="text-slate-400" aria-hidden="true">
                                ·
                              </span>
                              <span className="font-semibold text-blue-900">
                                Highlighted source
                              </span>
                            </>
                          ) : matchedCitation ? (
                            <>
                              <span className="text-slate-400" aria-hidden="true">
                                ·
                              </span>
                              <span className="font-semibold text-emerald-800">
                                Cited in answer
                              </span>
                            </>
                          ) : null}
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
                    <div
                      ref={(el) => {
                        chunkTextRefs.current[passage.chunk_id] = el;
                      }}
                      className={`mt-3 pt-3 border-t border-slate-100 text-xs text-slate-700 leading-relaxed whitespace-pre-wrap font-sans overflow-y-auto ${
                        isHighlighted ? 'max-h-96' : 'max-h-64'
                      }`}
                    >
                      {renderHighlightedText(
                        passage.text,
                        quoteToHighlight,
                        isHighlighted ? activeMarkRef : undefined,
                      )}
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
              {renderHighlightedText(currentPageContent.text, highlightedQuote, pageMarkRef)}
            </div>
          </div>
        ) : (
          <p className="text-xs text-slate-500">No page content available.</p>
        )}
      </div>
    </aside>
  );
}
