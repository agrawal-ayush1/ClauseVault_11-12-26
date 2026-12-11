import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Upload } from 'lucide-react';
import { ChatPanel } from './components/ChatPanel';
import { ChunkIndexView } from './components/ChunkIndexView';
import { DocumentSidebar } from './components/DocumentSidebar';
import { GuardrailAuditView } from './components/GuardrailAuditView';
import { PythonPipelineView } from './components/PythonPipelineView';
import { SourcePanel } from './components/SourcePanel';
import type {
  ChatMessage,
  Citation,
  DocumentDetail,
  DocumentSummary,
  EvalCase,
  EvalReport,
  PipelineScriptFile,
  QueryResponse,
} from './types';

type ActiveView = 'workspace' | 'audit' | 'chunks' | 'pipeline';

export default function App() {
  const [activeView, setActiveView] = useState<ActiveView>('workspace');
  const [documents, setDocuments] = useState<DocumentSummary[]>([]);
  const [activeDocId, setActiveDocId] = useState<string>('');
  const [activeDocDetail, setActiveDocDetail] = useState<DocumentDetail | null>(null);

  const [chunkSize, setChunkSize] = useState<number>(1000);
  const [overlap, setOverlap] = useState<number>(500);
  const [topK, setTopK] = useState<number>(4);

  const [chatByDoc, setChatByDoc] = useState<Record<string, ChatMessage[]>>({});
  const [activeMessageId, setActiveMessageId] = useState<string | null>(null);
  const [highlightedChunkId, setHighlightedChunkId] = useState<string | null>(null);
  const [highlightedQuote, setHighlightedQuote] = useState<string | null>(null);
  const [sourceTab, setSourceTab] = useState<'passages' | 'page'>('passages');
  const [selectedPage, setSelectedPage] = useState<number>(1);
  const [sourceExpanded, setSourceExpanded] = useState<boolean>(false);
  const [inspectNonce, setInspectNonce] = useState<number>(0);

  const [isUploading, setIsUploading] = useState(false);
  const [isReindexing, setIsReindexing] = useState(false);
  const [isQuerying, setIsQuerying] = useState(false);
  const [bannerError, setBannerError] = useState<string | null>(null);

  const [evalReport, setEvalReport] = useState<EvalReport | null>(null);
  const [isEvaluating, setIsEvaluating] = useState(false);
  const [evalError, setEvalError] = useState<string | null>(null);

  const [pipelineFiles, setPipelineFiles] = useState<PipelineScriptFile[]>([]);
  const [loadingPipeline, setLoadingPipeline] = useState(false);

  const headerFileInputRef = useRef<HTMLInputElement>(null);

  const loadDocumentDetail = useCallback(async (id: string) => {
    const res = await fetch(`/api/documents/${encodeURIComponent(id)}`);
    if (!res.ok) {
      throw new Error('Failed to load document details.');
    }
    const data = (await res.json()) as { document: DocumentDetail };
    setActiveDocDetail(data.document);
    setChunkSize(data.document.chunkSizeTokens);
    setOverlap(data.document.overlapTokens);
    setSelectedPage(1);
  }, []);

  const fetchDocuments = useCallback(async () => {
    try {
      const res = await fetch('/api/documents');
      if (!res.ok) throw new Error('Failed to load indexed documents.');
      const data = (await res.json()) as { documents: DocumentSummary[] };
      setDocuments(data.documents);
      if (data.documents.length > 0 && !activeDocId) {
        const firstId = data.documents[0].id;
        setActiveDocId(firstId);
        await loadDocumentDetail(firstId);
      }
    } catch (err) {
      setBannerError(err instanceof Error ? err.message : 'Unable to reach server.');
    }
  }, [activeDocId, loadDocumentDetail]);

  useEffect(() => {
    void fetchDocuments();
  }, [fetchDocuments]);

  useEffect(() => {
    if (activeView === 'pipeline' && pipelineFiles.length === 0 && !loadingPipeline) {
      setLoadingPipeline(true);
      fetch('/api/pipeline/files')
        .then((r) => r.json())
        .then((data: { files?: PipelineScriptFile[] }) => {
          setPipelineFiles(data.files ?? []);
        })
        .catch(() => {
          setBannerError('Unable to load Python pipeline scripts.');
        })
        .finally(() => setLoadingPipeline(false));
    }
  }, [activeView, pipelineFiles.length, loadingPipeline]);

  const handleSelectDocument = async (id: string) => {
    setBannerError(null);
    setActiveDocId(id);
    setHighlightedChunkId(null);
    setHighlightedQuote(null);
    setSourceTab('passages');

    const docMessages = chatByDoc[id] ?? [];
    const lastAssistant = [...docMessages].reverse().find((m) => m.role === 'assistant');
    setActiveMessageId(lastAssistant?.id ?? null);

    try {
      await loadDocumentDetail(id);
    } catch (err) {
      setBannerError(err instanceof Error ? err.message : 'Failed to load document.');
    }
  };

  const handleUploadFile = async (file: File, targetChunkSize: number, targetOverlap: number) => {
    setBannerError(null);
    setIsUploading(true);
    try {
      const formData = new FormData();
      formData.append('file', file);
      formData.append('chunkSize', String(targetChunkSize));
      formData.append('overlap', String(targetOverlap));

      const res = await fetch('/api/documents/upload', {
        method: 'POST',
        body: formData,
      });

      const data = (await res.json()) as { document?: DocumentDetail; error?: string };
      if (!res.ok || !data.document) {
        throw new Error(data.error || 'PDF upload and ingestion failed.');
      }

      const uploaded = data.document;
      setDocuments((prev) => [uploaded, ...prev]);
      setActiveDocId(uploaded.id);
      setActiveDocDetail(uploaded);
      setActiveMessageId(null);
      setHighlightedChunkId(null);
      setHighlightedQuote(null);
      setSourceTab('passages');
      setSelectedPage(1);
      setActiveView('workspace');
    } catch (err) {
      setBannerError(err instanceof Error ? err.message : 'PDF upload failed.');
    } finally {
      setIsUploading(false);
    }
  };

  const handleDeleteDocument = async (id: string) => {
    setBannerError(null);
    try {
      const res = await fetch(`/api/documents/${encodeURIComponent(id)}`, {
        method: 'DELETE',
      });
      if (!res.ok) {
        const data = (await res.json()) as { error?: string };
        throw new Error(data.error || 'Failed to delete document.');
      }

      const remaining = documents.filter((d) => d.id !== id);
      setDocuments(remaining);
      setChatByDoc((prev) => {
        const copy = { ...prev };
        delete copy[id];
        return copy;
      });

      if (activeDocId === id && remaining.length > 0) {
        await handleSelectDocument(remaining[0].id);
      }
    } catch (err) {
      setBannerError(err instanceof Error ? err.message : 'Unable to delete document.');
    }
  };

  const handleReindexDocument = async (
    id: string,
    targetChunkSize: number,
    targetOverlap: number,
  ) => {
    setBannerError(null);
    setIsReindexing(true);
    try {
      const res = await fetch(`/api/documents/${encodeURIComponent(id)}/reindex`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ chunkSize: targetChunkSize, overlap: targetOverlap }),
      });

      const data = (await res.json()) as { document?: DocumentDetail; error?: string };
      if (!res.ok || !data.document) {
        throw new Error(data.error || 'Failed to re-index document.');
      }

      const updated = data.document;
      setActiveDocDetail(updated);
      setDocuments((prev) => prev.map((d) => (d.id === updated.id ? updated : d)));
    } catch (err) {
      setBannerError(err instanceof Error ? err.message : 'Re-indexing failed.');
    } finally {
      setIsReindexing(false);
    }
  };

  const handleSendQuestion = async (question: string) => {
    if (!activeDocId) return;
    setBannerError(null);

    const userMsg: ChatMessage = {
      id: `user-${Date.now()}`,
      role: 'user',
      content: question,
      timestamp: new Date().toISOString(),
    };

    setChatByDoc((prev) => ({
      ...prev,
      [activeDocId]: [...(prev[activeDocId] ?? []), userMsg],
    }));

    setIsQuerying(true);

    try {
      const res = await fetch('/api/query', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ documentId: activeDocId, question, topK }),
      });

      const data = (await res.json()) as QueryResponse & { error?: string };
      const assistantId = `asst-${Date.now()}`;

      if (!res.ok) {
        const errMsg: ChatMessage = {
          id: assistantId,
          role: 'assistant',
          content: '',
          timestamp: new Date().toISOString(),
          error: data.error || 'Failed to generate grounded response.',
        };
        setChatByDoc((prev) => ({
          ...prev,
          [activeDocId]: [...(prev[activeDocId] ?? []), errMsg],
        }));
        setActiveMessageId(assistantId);
        return;
      }

      const asstMsg: ChatMessage = {
        id: assistantId,
        role: 'assistant',
        content: data.answer,
        timestamp: new Date().toISOString(),
        response: data,
      };

      setChatByDoc((prev) => ({
        ...prev,
        [activeDocId]: [...(prev[activeDocId] ?? []), asstMsg],
      }));
      setActiveMessageId(assistantId);
      setSourceTab('passages');

      if (data.citations.length > 0) {
        setHighlightedChunkId(data.citations[0].chunkId);
        setHighlightedQuote(data.citations[0].quote);
        setSelectedPage(data.citations[0].pageNumbers[0] ?? 1);
        setInspectNonce((n) => n + 1);
      } else if (data.retrievedPassages.length > 0) {
        setHighlightedChunkId(data.retrievedPassages[0].chunk_id);
        setHighlightedQuote(null);
        setSelectedPage(data.retrievedPassages[0].page_start);
      }
    } catch (err) {
      const assistantId = `asst-${Date.now()}`;
      const errMsg: ChatMessage = {
        id: assistantId,
        role: 'assistant',
        content: '',
        timestamp: new Date().toISOString(),
        error: err instanceof Error ? err.message : 'Network error during query.',
      };
      setChatByDoc((prev) => ({
        ...prev,
        [activeDocId]: [...(prev[activeDocId] ?? []), errMsg],
      }));
      setActiveMessageId(assistantId);
    } finally {
      setIsQuerying(false);
    }
  };

  const handleCitationClick = (messageId: string, citation: Citation) => {
    setActiveMessageId(messageId);
    setHighlightedChunkId(citation.chunkId);
    setHighlightedQuote(citation.quote);
    setSelectedPage(citation.pageNumbers[0] ?? 1);
    setSourceTab('passages');
    setInspectNonce((n) => n + 1);
  };

  const handlePageReferenceClick = (messageId: string, pageNum: number) => {
    setActiveMessageId(messageId);
    const messages = chatByDoc[activeDocId] ?? [];
    const targetMsg = messages.find((m) => m.id === messageId);
    const matchingCit = targetMsg?.response?.citations.find((c) =>
      c.pageNumbers.includes(pageNum),
    );
    const matchingPassage = targetMsg?.response?.retrievedPassages.find((p) =>
      p.page_numbers.includes(pageNum),
    );

    if (matchingCit) {
      setHighlightedChunkId(matchingCit.chunkId);
      setHighlightedQuote(matchingCit.quote);
      setSelectedPage(pageNum);
      setSourceTab('passages');
    } else if (matchingPassage) {
      setHighlightedChunkId(matchingPassage.chunk_id);
      setHighlightedQuote(null);
      setSelectedPage(pageNum);
      setSourceTab('passages');
    } else {
      setSelectedPage(pageNum);
      setSourceTab('page');
    }
    setInspectNonce((n) => n + 1);
  };

  const handleRunEvaluation = async (cases: EvalCase[]) => {
    if (!activeDocId) return;
    setIsEvaluating(true);
    setEvalError(null);
    try {
      const res = await fetch('/api/evaluate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ documentId: activeDocId, cases, topK }),
      });

      const data = (await res.json()) as { report?: EvalReport; error?: string };
      if (!res.ok || !data.report) {
        throw new Error(data.error || 'Guardrail evaluation failed.');
      }
      setEvalReport(data.report);
    } catch (err) {
      setEvalError(err instanceof Error ? err.message : 'Guardrail audit failed.');
    } finally {
      setIsEvaluating(false);
    }
  };

  const currentMessages = chatByDoc[activeDocId] ?? [];
  const activeMessage =
    currentMessages.find((m) => m.id === activeMessageId) ??
    [...currentMessages].reverse().find((m) => m.role === 'assistant') ??
    null;

  return (
    <div className="min-h-screen lg:h-screen flex flex-col bg-slate-50 text-slate-900">
      {/* Strict 3-Zone Top Bar Contract */}
      <header className="h-14 px-6 bg-white border-b border-slate-200 flex items-center justify-between gap-8 shrink-0">
        {/* Zone 1: Single text element Brand wordmark */}
        <button
          type="button"
          onClick={() => setActiveView('workspace')}
          className="text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-blue-900 rounded"
        >
          ClauseVault
        </button>

        {/* Zone 2: 4 concise single-line text navigation links */}
        <nav
          aria-label="Primary navigation"
          className="flex items-center gap-6 overflow-x-auto text-sm font-medium"
        >
          {(
            [
              ['workspace', 'Workspace'],
              ['audit', 'Guardrail Audit'],
              ['chunks', 'Chunk Index'],
              ['pipeline', 'Python Pipeline'],
            ] as const
          ).map(([viewKey, label]) => {
            const isCurrent = activeView === viewKey;
            return (
              <button
                key={viewKey}
                type="button"
                onClick={() => setActiveView(viewKey)}
                className={`py-4 border-b-2 transition-colors whitespace-nowrap shrink-0 ${
                  isCurrent
                    ? 'border-blue-900 text-blue-950'
                    : 'border-transparent text-slate-600 hover:text-slate-900 hover:border-slate-300'
                }`}
              >
                {label}
              </button>
            );
          })}
        </nav>

        {/* Zone 3: 1 primary CTA button */}
        <div className="shrink-0">
          <input
            ref={headerFileInputRef}
            type="file"
            accept=".pdf,application/pdf"
            className="hidden"
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) {
                void handleUploadFile(file, chunkSize, overlap);
              }
              e.target.value = '';
            }}
          />
          <button
            type="button"
            disabled={isUploading}
            onClick={() => headerFileInputRef.current?.click()}
            className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-white bg-blue-900 hover:bg-blue-800 disabled:bg-slate-400 rounded-md transition-colors whitespace-nowrap shrink-0"
          >
            <Upload className="w-3.5 h-3.5" />
            <span>{isUploading ? 'Indexing PDF...' : 'Upload PDF'}</span>
          </button>
        </div>
      </header>

      {/* Global Error Notice (only shown on real error) */}
      {bannerError && (
        <div className="px-6 py-2.5 bg-red-50 border-b border-red-200 flex items-center justify-between gap-4 text-xs text-red-800 shrink-0">
          <span>{bannerError}</span>
          <button
            type="button"
            onClick={() => setBannerError(null)}
            className="font-medium underline whitespace-nowrap shrink-0"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Main Content Area */}
      <main className="flex-1 flex flex-col lg:flex-row lg:overflow-hidden">
        {activeView !== 'pipeline' && (
          <DocumentSidebar
            documents={documents}
            activeDocId={activeDocId}
            onSelectDocument={(id) => void handleSelectDocument(id)}
            onUploadFile={handleUploadFile}
            onDeleteDocument={handleDeleteDocument}
            onReindexDocument={handleReindexDocument}
            chunkSize={chunkSize}
            overlap={overlap}
            topK={topK}
            onChangeChunkSize={setChunkSize}
            onChangeOverlap={setOverlap}
            onChangeTopK={setTopK}
            isUploading={isUploading}
            isReindexing={isReindexing}
          />
        )}

        {activeView === 'workspace' && (
          <>
            <ChatPanel
              document={activeDocDetail}
              messages={currentMessages}
              activeMessageId={activeMessage?.id ?? null}
              highlightedChunkId={highlightedChunkId}
              highlightedQuote={highlightedQuote}
              isQuerying={isQuerying}
              onSendQuestion={handleSendQuestion}
              onSelectMessage={(id) => {
                setActiveMessageId(id);
                setSourceTab('passages');
              }}
              onCitationClick={handleCitationClick}
              onPageReferenceClick={handlePageReferenceClick}
              onClearChat={() => {
                setChatByDoc((prev) => ({ ...prev, [activeDocId]: [] }));
                setActiveMessageId(null);
                setHighlightedChunkId(null);
                setHighlightedQuote(null);
              }}
            />

            <SourcePanel
              document={activeDocDetail}
              activeMessage={activeMessage}
              highlightedChunkId={highlightedChunkId}
              highlightedQuote={highlightedQuote}
              inspectNonce={inspectNonce}
              activeTab={sourceTab}
              selectedPage={selectedPage}
              expanded={sourceExpanded}
              onChangeTab={setSourceTab}
              onSelectPage={setSelectedPage}
              onSelectChunk={(chunkId) => {
                setHighlightedChunkId(chunkId);
                const cit = activeMessage?.response?.citations.find(
                  (c) => c.chunkId === chunkId,
                );
                setHighlightedQuote(cit?.quote ?? null);
                setInspectNonce((n) => n + 1);
              }}
              onToggleExpand={() => setSourceExpanded((prev) => !prev)}
            />
          </>
        )}

        {activeView === 'audit' && (
          <GuardrailAuditView
            document={activeDocDetail}
            topK={topK}
            report={evalReport}
            isRunning={isEvaluating}
            error={evalError}
            onRunEvaluation={handleRunEvaluation}
          />
        )}

        {activeView === 'chunks' && <ChunkIndexView document={activeDocDetail} />}

        {activeView === 'pipeline' && (
          <PythonPipelineView files={pipelineFiles} isLoading={loadingPipeline} />
        )}
      </main>
    </div>
  );
}
