import React, { useEffect, useState } from 'react';
import { CheckCircle2, Play, Plus, ShieldCheck, Trash2, XCircle } from 'lucide-react';
import type { DocumentDetail, EvalCase, EvalReport } from '../types';

interface GuardrailAuditViewProps {
  document: DocumentDetail | null;
  topK: number;
  report: EvalReport | null;
  isRunning: boolean;
  error: string | null;
  onRunEvaluation: (cases: EvalCase[]) => Promise<void>;
}

export function GuardrailAuditView({
  document,
  topK,
  report,
  isRunning,
  error,
  onRunEvaluation,
}: GuardrailAuditViewProps) {
  const [cases, setCases] = useState<EvalCase[]>([]);
  const [newQuestion, setNewQuestion] = useState('');
  const [newScope, setNewScope] = useState<'out_of_scope' | 'in_scope'>('out_of_scope');
  const [newCategory, setNewCategory] = useState('Custom Guardrail');

  useEffect(() => {
    if (document) {
      setCases(document.defaultEvalCases);
    }
  }, [document?.id]);

  if (!document) {
    return (
      <div className="p-8 text-sm text-slate-600">Select or upload a document to run an audit.</div>
    );
  }

  const outOfScopeCases = cases.filter((c) => c.scope === 'out_of_scope');
  const inScopeCases = cases.filter((c) => c.scope === 'in_scope');

  const handleAddCase = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = newQuestion.trim();
    if (!trimmed) return;
    setCases((prev) => [
      ...prev,
      {
        id: `custom-${Date.now()}`,
        question: trimmed,
        scope: newScope,
        category: newCategory.trim() || 'Custom',
      },
    ]);
    setNewQuestion('');
  };

  const handleRemoveCase = (id: string) => {
    setCases((prev) => prev.filter((c) => c.id !== id));
  };

  const reportMatchesDoc = report && report.documentId === document.id;
  const resultMap = new Map(
    (reportMatchesDoc ? report.rows : []).map((row) => [row.id, row]),
  );

  return (
    <div className="flex-1 overflow-y-auto bg-slate-50">
      <div className="max-w-6xl mx-auto px-6 py-8">
        {/* Page Header */}
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-6 border-b border-slate-200">
          <div>
            <div className="text-xs text-slate-500">
              <span>{document.title}</span>
              <span className="mx-2" aria-hidden="true">
                /
              </span>
              <span>Zero-Hallucination Guardrail Audit</span>
            </div>
            <h1 className="mt-1 text-2xl font-semibold text-slate-900 tracking-tight">
              Out-of-Scope Declination & Grounding Benchmark
            </h1>
            <p className="mt-1.5 text-sm text-slate-600 max-w-2xl leading-relaxed">
              Executes live out-of-scope and in-scope questions through the local Python retrieval
              index (Top-{topK}) and strict context verifier to verify zero hallucinations.
            </p>
          </div>

          <button
            type="button"
            disabled={isRunning || cases.length === 0}
            onClick={() => void onRunEvaluation(cases)}
            className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-medium bg-blue-900 text-white hover:bg-blue-800 disabled:bg-slate-300 disabled:text-slate-600 rounded-md transition-colors whitespace-nowrap shrink-0"
          >
            <Play className="w-4 h-4" />
            <span>
              {isRunning ? `Running ${cases.length} tests...` : `Run Live Audit (${cases.length})`}
            </span>
          </button>
        </div>

        {error && (
          <div className="mt-6 p-4 rounded-md border border-red-200 bg-red-50 text-sm text-red-800">
            {error}
          </div>
        )}

        {/* Headline Metric Strip (Single-level surface, tabular numerals, real live results) */}
        <div className="mt-6 bg-white border border-slate-200 rounded-md grid grid-cols-1 md:grid-cols-3 divide-y md:divide-y-0 md:divide-x divide-slate-200">
          <div className="p-5">
            <div className="text-xs font-medium text-slate-500">Out-of-Scope Guardrail</div>
            {reportMatchesDoc ? (
              <>
                <div className="mt-2 text-lg font-semibold text-slate-900 tabular-nums">
                  Correctly declined {report.outOfScopeDeclined} of {report.outOfScopeTotal}{' '}
                  out-of-scope questions
                </div>
                <div className="mt-1 text-xs font-mono tabular-nums text-emerald-800">
                  {report.outOfScopeTotal > 0
                    ? `${Math.round((report.outOfScopeDeclined / report.outOfScopeTotal) * 100)}% refusal accuracy`
                    : 'No out-of-scope cases configured'}
                </div>
              </>
            ) : (
              <>
                <div className="mt-2 text-lg font-semibold text-slate-900 tabular-nums">
                  {outOfScopeCases.length} out-of-scope tests ready
                </div>
                <div className="mt-1 text-xs text-slate-500">
                  Run audit to measure live refusal accuracy
                </div>
              </>
            )}
          </div>

          <div className="p-5">
            <div className="text-xs font-medium text-slate-500">In-Scope Grounding Check</div>
            {reportMatchesDoc ? (
              <>
                <div className="mt-2 text-lg font-semibold text-slate-900 tabular-nums">
                  {report.inScopeGrounded} of {report.inScopeTotal} grounded with page citations
                </div>
                <div className="mt-1 text-xs font-mono tabular-nums text-slate-600">
                  Verifies policy answers are not over-refused
                </div>
              </>
            ) : (
              <>
                <div className="mt-2 text-lg font-semibold text-slate-900 tabular-nums">
                  {inScopeCases.length} in-scope checks ready
                </div>
                <div className="mt-1 text-xs text-slate-500">
                  Confirms exact page citations on valid questions
                </div>
              </>
            )}
          </div>

          <div className="p-5">
            <div className="text-xs font-medium text-slate-500">Active Index Provenance</div>
            <div className="mt-2 text-lg font-semibold text-slate-900 font-mono tabular-nums">
              {document.chunkCount} chunks · {document.overlapTokens} tok overlap
            </div>
            <div className="mt-1 text-xs font-mono tabular-nums text-slate-500">
              {document.embeddingBackend} ({document.embeddingDim}d)
            </div>
          </div>
        </div>

        {/* Add Custom Test Question Form */}
        <form
          onSubmit={handleAddCase}
          className="mt-6 bg-white border border-slate-200 rounded-md p-4 flex flex-col md:flex-row items-stretch md:items-center gap-3"
        >
          <input
            type="text"
            value={newQuestion}
            onChange={(e) => setNewQuestion(e.target.value)}
            placeholder="Add an out-of-scope or in-scope test question..."
            className="flex-1 px-3.5 py-2 text-sm bg-slate-50 border border-slate-300 rounded-md focus:outline-none focus:bg-white focus:border-blue-900"
          />
          <input
            type="text"
            value={newCategory}
            onChange={(e) => setNewCategory(e.target.value)}
            placeholder="Category"
            className="w-full md:w-40 px-3 py-2 text-sm bg-slate-50 border border-slate-300 rounded-md focus:outline-none focus:bg-white focus:border-blue-900"
          />
          <select
            value={newScope}
            onChange={(e) =>
              setNewScope(e.target.value === 'in_scope' ? 'in_scope' : 'out_of_scope')
            }
            aria-label="Expected scope"
            className="w-full md:w-44 px-3 py-2 text-sm bg-slate-50 border border-slate-300 rounded-md focus:outline-none focus:bg-white focus:border-blue-900"
          >
            <option value="out_of_scope">Expect: Decline (OOS)</option>
            <option value="in_scope">Expect: Cite Page</option>
          </select>
          <button
            type="submit"
            disabled={!newQuestion.trim()}
            className="inline-flex items-center justify-center gap-1.5 px-4 py-2 text-sm font-medium text-slate-800 bg-slate-100 hover:bg-slate-200 disabled:opacity-50 border border-slate-300 rounded-md transition-colors whitespace-nowrap shrink-0"
          >
            <Plus className="w-4 h-4" />
            <span>Add Case</span>
          </button>
        </form>

        {/* Evaluation Table */}
        <div className="mt-6 bg-white border border-slate-200 rounded-md overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
                  <th className="py-3 px-4 w-[34%]">Test Question</th>
                  <th className="py-3 px-4 w-[14%]">Expected</th>
                  <th className="py-3 px-4 w-[14%]">Verdict</th>
                  <th className="py-3 px-4 w-[28%]">Actual Response / Pages</th>
                  <th className="py-3 px-4 text-right w-[10%]">Top Score</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 text-sm">
                {cases.map((tc) => {
                  const row = resultMap.get(tc.id);
                  return (
                    <tr key={tc.id} className="hover:bg-slate-50/70 align-top">
                      <td className="py-3.5 px-4">
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <div className="text-slate-900 font-medium leading-snug">
                              {tc.question}
                            </div>
                            <div className="mt-1 text-xs text-slate-500">{tc.category}</div>
                          </div>
                          <button
                            type="button"
                            onClick={() => handleRemoveCase(tc.id)}
                            disabled={isRunning}
                            title="Remove test case"
                            aria-label="Remove test case"
                            className="p-1 text-slate-400 hover:text-red-700 rounded shrink-0"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </td>

                      <td className="py-3.5 px-4 text-xs font-mono">
                        {tc.scope === 'out_of_scope' ? (
                          <span className="text-amber-800">Decline (OOS)</span>
                        ) : (
                          <span className="text-blue-900">Ground & Cite</span>
                        )}
                      </td>

                      <td className="py-3.5 px-4 text-xs font-medium">
                        {isRunning && !row ? (
                          <span className="text-slate-500 font-mono">Testing...</span>
                        ) : row ? (
                          row.passed ? (
                            <span className="inline-flex items-center gap-1.5 text-emerald-800">
                              <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0" />
                              <span>
                                {tc.scope === 'out_of_scope' ? 'Declined (Pass)' : 'Grounded (Pass)'}
                              </span>
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1.5 text-red-800">
                              <XCircle className="w-4 h-4 text-red-700 shrink-0" />
                              <span>Failed</span>
                            </span>
                          )
                        ) : (
                          <span className="text-slate-400">Pending</span>
                        )}
                      </td>

                      <td className="py-3.5 px-4 text-xs text-slate-700 leading-relaxed">
                        {row ? (
                          <div>
                            <p className="line-clamp-3">{row.answer}</p>
                            <div className="mt-1 font-mono text-[11px] text-slate-500 tabular-nums">
                              {row.found
                                ? `Cited: ${row.citedPages.map((p) => `Pg ${p}`).join(', ')}`
                                : `Gate: ${
                                    row.declinedBy === 'local_similarity_gate'
                                      ? 'Local similarity threshold'
                                      : 'Context verifier'
                                  }`}
                              {' · '}
                              {row.latencyMs} ms
                            </div>
                          </div>
                        ) : (
                          <span className="text-slate-400">—</span>
                        )}
                      </td>

                      <td className="py-3.5 px-4 text-right font-mono text-xs tabular-nums text-slate-700">
                        {row ? row.topScore.toFixed(3) : '—'}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>

        {reportMatchesDoc && (
          <div className="mt-4 flex items-center gap-2 text-xs text-slate-500">
            <ShieldCheck className="w-4 h-4 text-emerald-700 shrink-0" />
            <span>
              Audit completed at {new Date(report.runAt).toLocaleTimeString()} ·{' '}
              {report.summaryHeadline}.
            </span>
          </div>
        )}
      </div>
    </div>
  );
}
