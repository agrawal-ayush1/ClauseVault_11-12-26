import React, { useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowUp,
  BookOpen,
  CheckCircle2,
  RotateCcw,
  ShieldAlert,
} from 'lucide-react';
import type { ChatMessage, Citation, DocumentDetail } from '../types';

interface ChatPanelProps {
  document: DocumentDetail | null;
  messages: ChatMessage[];
  activeMessageId: string | null;
  highlightedChunkId: string | null;
  highlightedQuote: string | null;
  isQuerying: boolean;
  onSendQuestion: (question: string) => Promise<void>;
  onSelectMessage: (messageId: string) => void;
  onCitationClick: (messageId: string, citation: Citation) => void;
  onPageReferenceClick: (messageId: string, pageNum: number) => void;
  onClearChat: () => void;
}

function renderAnswerWithClickablePages(
  text: string,
  messageId: string,
  onPageClick: (messageId: string, pageNum: number) => void,
) {
  // Match inline citations like [Page 4], [Pages 4-5], [Pages 2, 3]
  const regex = /(\[Pages?\s+\d+(?:\s*[-–,]\s*\d+)*\])/gi;
  const parts = text.split(regex);

  return parts.map((part, idx) => {
    const match = part.match(/^\[Pages?\s+(\d+)/i);
    if (match) {
      const firstPage = Number(match[1]);
      return (
        <button
          key={`${messageId}-pg-${idx}`}
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onPageClick(messageId, firstPage);
          }}
          className="inline-flex items-center mx-0.5 px-1.5 py-0.5 font-mono text-xs font-medium tabular-nums text-blue-900 bg-blue-50 hover:bg-blue-100 border border-blue-200 rounded transition-colors align-baseline"
          title={`Inspect source passage on Page ${firstPage}`}
        >
          {part}
        </button>
      );
    }
    return <React.Fragment key={`${messageId}-txt-${idx}`}>{part}</React.Fragment>;
  });
}

export function ChatPanel({
  document,
  messages,
  activeMessageId,
  highlightedChunkId,
  highlightedQuote,
  isQuerying,
  onSendQuestion,
  onSelectMessage,
  onCitationClick,
  onPageReferenceClick,
  onClearChat,
}: ChatPanelProps) {
  const [input, setInput] = useState('');
  const endRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages.length, isQuerying]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = input.trim();
    if (!trimmed || isQuerying || !document) return;
    setInput('');
    await onSendQuestion(trimmed);
  };

  if (!document) {
    return (
      <section className="flex-1 flex items-center justify-center p-8 bg-slate-50">
        <div className="max-w-md text-center">
          <p className="text-sm text-slate-600">Loading indexed policy documents...</p>
        </div>
      </section>
    );
  }

  return (
    <section className="flex-1 min-w-0 flex flex-col bg-slate-50 lg:h-full overflow-hidden">
      {/* Document Context Header */}
      <div className="px-6 py-4 bg-white border-b border-slate-200 flex items-center justify-between gap-4 shrink-0">
        <div className="min-w-0">
          <h1 className="text-base font-semibold text-slate-900 truncate">
            {document.title}
          </h1>
          <div className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-slate-500 tabular-nums">
            <span className="font-mono text-slate-600">{document.filename}</span>
            <span aria-hidden="true">·</span>
            <span>{document.pageCount} pages</span>
            <span aria-hidden="true">·</span>
            <span>{document.chunkCount} chunks</span>
            <span aria-hidden="true">·</span>
            <span>{document.overlapTokens}-token overlap</span>
            <span aria-hidden="true">·</span>
            <span>Local {document.embeddingDim}d vectors</span>
          </div>
        </div>

        {messages.length > 0 && (
          <button
            type="button"
            onClick={onClearChat}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-600 hover:text-slate-900 bg-white border border-slate-200 hover:border-slate-300 rounded-md transition-colors whitespace-nowrap shrink-0"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>New Thread</span>
          </button>
        )}
      </div>

      {/* Scrollable Q&A Stream */}
      <div className="flex-1 overflow-y-auto px-6 py-6">
        {messages.length === 0 ? (
          <div className="max-w-2xl mx-auto py-8">
            <h2 className="text-xl font-semibold text-slate-900 tracking-tight">
              Ask a citation-grounded question
            </h2>
            <p className="mt-2 text-sm text-slate-600 leading-relaxed max-w-[65ch]">
              Every answer is retrieved strictly from the locally embedded chunks of{' '}
              <span className="font-medium text-slate-800">{document.title}</span> and cites exact
              source page numbers. Questions outside this document are declined as{' '}
              <span className="font-mono text-xs text-slate-800">Not found in the document.</span>
            </p>

            <div className="mt-6">
              <div className="text-xs font-semibold text-slate-500 mb-2.5">
                Try a policy query or out-of-scope guardrail test
              </div>
              <div className="grid grid-cols-1 gap-2">
                {document.starterQuestions.map((item, idx) => (
                  <button
                    key={idx}
                    type="button"
                    disabled={isQuerying}
                    onClick={() => void onSendQuestion(item.question)}
                    className="w-full text-left p-3.5 bg-white border border-slate-200 hover:border-blue-900/40 rounded-md transition-colors flex items-start justify-between gap-4 group focus-visible:outline-2 focus-visible:outline-blue-900"
                  >
                    <span className="text-sm text-slate-800 group-hover:text-blue-950 leading-snug">
                      {item.question}
                    </span>
                    <span
                      className={`text-xs font-mono shrink-0 mt-0.5 ${
                        item.scope === 'out_of_scope' ? 'text-amber-700' : 'text-slate-500'
                      }`}
                    >
                      {item.scope === 'out_of_scope' ? 'Out-of-scope test' : 'In-scope'}
                    </span>
                  </button>
                ))}
              </div>
            </div>
          </div>
        ) : (
          <div className="max-w-3xl mx-auto space-y-5">
            {messages.map((msg) => {
              if (msg.role === 'user') {
                return (
                  <div key={msg.id} className="flex justify-end">
                    <div className="max-w-[85%] bg-blue-900 text-white px-4 py-3 rounded-md text-sm leading-relaxed">
                      {msg.content}
                    </div>
                  </div>
                );
              }

              const isSelected = msg.id === activeMessageId;
              const resp = msg.response;

              return (
                <div
                  key={msg.id}
                  onClick={() => onSelectMessage(msg.id)}
                  className={`rounded-md bg-white border transition-colors p-5 cursor-pointer ${
                    isSelected
                      ? 'border-blue-900/50 ring-1 ring-blue-900/15'
                      : 'border-slate-200 hover:border-slate-300'
                  }`}
                >
                  {msg.error ? (
                    <div className="flex items-start gap-2.5 text-sm text-red-700">
                      <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                      <div>
                        <div className="font-medium">Verification request failed</div>
                        <p className="mt-1 text-slate-600">{msg.error}</p>
                      </div>
                    </div>
                  ) : resp ? (
                    <>
                      {/* Explicit Grounding Status Line (color + icon + text label, no pills) */}
                      <div className="flex flex-wrap items-center justify-between gap-2 pb-3 mb-3 border-b border-slate-100">
                        {resp.found ? (
                          <div className="flex items-center gap-2 text-xs font-medium text-emerald-800">
                            <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0" />
                            <span>Grounded in retrieved source passages</span>
                          </div>
                        ) : (
                          <div className="flex items-center gap-2 text-xs font-medium text-amber-800">
                            <ShieldAlert className="w-4 h-4 text-amber-700 shrink-0" />
                            <span>
                              Declined — Not present in document
                              {resp.declinedBy === 'local_similarity_gate'
                                ? ' (below local retrieval threshold)'
                                : ' (strict context verifier)'}
                            </span>
                          </div>
                        )}

                        <div className="flex items-center gap-2 text-xs font-mono tabular-nums text-slate-500">
                          <span>Top score {resp.topScore.toFixed(3)}</span>
                          <span aria-hidden="true">·</span>
                          <span>{resp.retrievedPassages.length} passages</span>
                          <span aria-hidden="true">·</span>
                          <span>{resp.retrievalMs + resp.generationMs} ms</span>
                        </div>
                      </div>

                      {/* Answer Body */}
                      <div
                        className={`text-[15px] leading-relaxed ${
                          resp.found ? 'text-slate-900' : 'text-slate-700 font-medium'
                        }`}
                      >
                        {renderAnswerWithClickablePages(
                          resp.answer,
                          msg.id,
                          onPageReferenceClick,
                        )}
                      </div>

                      {/* Quoted Source Pages Summary */}
                      {resp.found && resp.citations.length > 0 && (
                        <div className="mt-4 pt-3.5 border-t border-slate-100">
                          <div className="text-xs font-semibold text-slate-500 mb-2">
                            Quoted Source Pages
                          </div>
                          <div className="space-y-2">
                            {resp.citations.map((cit, cIdx) => {
                              const pagesStr =
                                cit.pageNumbers.length === 1
                                  ? `Page ${cit.pageNumbers[0]}`
                                  : `Pages ${cit.pageNumbers.join(', ')}`;
                              const isActiveCitation =
                                isSelected &&
                                highlightedChunkId === cit.chunkId &&
                                highlightedQuote === cit.quote;

                              return (
                                <button
                                  key={`${msg.id}-cit-${cIdx}`}
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    onCitationClick(msg.id, cit);
                                  }}
                                  className={`w-full text-left p-2.5 rounded border transition-colors ${
                                    isActiveCitation
                                      ? 'bg-amber-50/70 border-amber-400/80 ring-1 ring-amber-300/60'
                                      : 'bg-slate-50 hover:bg-blue-50/50 border-slate-200/80 hover:border-blue-900/30'
                                  }`}
                                >
                                  <div className="flex items-center justify-between gap-2 text-xs font-mono tabular-nums text-blue-900">
                                    <span className="font-medium">
                                      {pagesStr} · {cit.chunkId}
                                    </span>
                                    <span
                                      className={`inline-flex items-center gap-1 ${
                                        isActiveCitation
                                          ? 'text-blue-900 font-medium'
                                          : 'text-slate-500'
                                      }`}
                                    >
                                      <BookOpen className="w-3 h-3" />
                                      <span>
                                        {isActiveCitation
                                          ? 'Highlighted in source'
                                          : 'Inspect source'}
                                      </span>
                                    </span>
                                  </div>
                                  <p className="mt-1 text-xs text-slate-700 leading-relaxed">
                                    “{cit.quote}”
                                  </p>
                                </button>
                              );
                            })}
                          </div>
                        </div>
                      )}
                    </>
                  ) : null}
                </div>
              );
            })}

            {isQuerying && (
              <div className="rounded-md bg-white border border-slate-200 p-5">
                <div className="flex items-center gap-2.5 text-xs font-mono text-slate-600">
                  <span className="inline-block w-3.5 h-3.5 border-2 border-blue-900 border-t-transparent rounded-full animate-spin" />
                  <span>
                    Searching local 512d vector index and verifying context grounding...
                  </span>
                </div>
              </div>
            )}
            <div ref={endRef} />
          </div>
        )}
      </div>

      {/* Chat Composer */}
      <div className="p-4 bg-white border-t border-slate-200 shrink-0">
        <form onSubmit={handleSubmit} className="max-w-3xl mx-auto flex items-end gap-2.5">
          <div className="flex-1">
            <label htmlFor="rag-question-input" className="sr-only">
              Ask a question about {document.title}
            </label>
            <input
              id="rag-question-input"
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              disabled={isQuerying}
              placeholder={`Ask about ${document.title}...`}
              className="w-full px-4 py-2.5 text-sm bg-slate-50 border border-slate-300 rounded-md text-slate-900 placeholder:text-slate-400 focus:outline-none focus:bg-white focus:border-blue-900 focus:ring-1 focus:ring-blue-900 transition-colors"
            />
          </div>
          <button
            type="submit"
            disabled={isQuerying || !input.trim()}
            className="inline-flex items-center gap-1.5 px-4 py-2.5 text-sm font-medium bg-blue-900 text-white rounded-md hover:bg-blue-800 disabled:bg-slate-200 disabled:text-slate-500 transition-colors whitespace-nowrap shrink-0"
          >
            <span>Ask</span>
            <ArrowUp className="w-4 h-4" />
          </button>
        </form>
      </div>
    </section>
  );
}
