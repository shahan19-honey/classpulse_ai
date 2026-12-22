import { useState } from "react";
import {
  AlertCircle,
  CheckCircle2,
  Loader2,
  Lock,
  RotateCcw,
  Send,
  SlidersHorizontal,
} from "lucide-react";
import type {
  AdvisorMessage,
  AnonymizedTelemetryPayload,
  InsightEvaluation,
  InsightRecord,
} from "../types/classroom";
import { DEFAULT_SYSTEM_PROMPT } from "../lib/classroomData";

interface InsightsViewProps {
  telemetryPayload: AnonymizedTelemetryPayload;
  systemPrompt: string;
  onChangeSystemPrompt: (val: string) => void;
  insights: InsightRecord[];
  onSaveInsight: (record: InsightRecord) => void;
  onSaveEvaluation: (evaluation: InsightEvaluation) => void;
}

const RUBRIC_CRITERIA: Array<{
  key: "relevance" | "consistency" | "actionability" | "privacyCompliance";
  label: string;
  description: string;
}> = [
  {
    key: "relevance",
    label: "Relevance to Session",
    description: "Recommendations directly reflect the observed attention timeline and talk balance.",
  },
  {
    key: "consistency",
    label: "Internal Consistency",
    description: "Diagnoses align mathematically with the reported engagement and acoustic metrics.",
  },
  {
    key: "actionability",
    label: "Teaching Actionability",
    description: "Steps are concrete and timed so an educator can apply them immediately.",
  },
  {
    key: "privacyCompliance",
    label: "Privacy Governance",
    description: "Contains zero speculative judgments about individual students or identities.",
  },
];

export function InsightsView({
  telemetryPayload,
  systemPrompt,
  onChangeSystemPrompt,
  insights,
  onSaveInsight,
  onSaveEvaluation,
}: InsightsViewProps) {
  const [educatorFocus, setEducatorFocus] = useState("");
  const [generating, setGenerating] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<"insights" | "prompt" | "payload">("insights");
  const [selectedId, setSelectedId] = useState<string | null>(insights[0]?.id || null);

  // Follow-up advisor Q&A state
  const [messages, setMessages] = useState<AdvisorMessage[]>([]);
  const [questionInput, setQuestionInput] = useState("");
  const [asking, setAsking] = useState(false);
  const [askError, setAskError] = useState<string | null>(null);

  const selectedInsight =
    insights.find((item) => item.id === selectedId) || insights[0] || null;

  // Draft evaluation state keyed to selected insight
  const [evalDraft, setEvalDraft] = useState<Record<string, Omit<InsightEvaluation, "insightId" | "evaluatedAt">>>({});
  const [evalSavedId, setEvalSavedId] = useState<string | null>(null);

  const currentDraft = selectedInsight
    ? evalDraft[selectedInsight.id] ||
      (selectedInsight.evaluation
        ? {
            relevance: selectedInsight.evaluation.relevance,
            consistency: selectedInsight.evaluation.consistency,
            actionability: selectedInsight.evaluation.actionability,
            privacyCompliance: selectedInsight.evaluation.privacyCompliance,
            notes: selectedInsight.evaluation.notes,
          }
        : {
            relevance: 4,
            consistency: 4,
            actionability: 4,
            privacyCompliance: 5,
            notes: "",
          })
    : null;

  const updateDraftField = (
    insightId: string,
    patch: Partial<Omit<InsightEvaluation, "insightId" | "evaluatedAt">>
  ) => {
    const base =
      evalDraft[insightId] || {
        relevance: 4,
        consistency: 4,
        actionability: 4,
        privacyCompliance: 5,
        notes: "",
      };
    setEvalDraft((prev) => ({ ...prev, [insightId]: { ...base, ...patch } }));
    setEvalSavedId(null);
  };

  const handleGenerate = async () => {
    setGenerating(true);
    setErrorMsg(null);
    try {
      const response = await fetch("/api/insights/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          telemetry: telemetryPayload,
          systemInstruction: systemPrompt,
          educatorFocus: educatorFocus.trim(),
        }),
      });
      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.error || "Unable to generate teaching insights.");
      }

      const newRecord: InsightRecord = {
        id: `ins-${Date.now()}`,
        sessionTitle: telemetryPayload.sessionTitle,
        generatedAt: data.generatedAt || new Date().toISOString(),
        model: data.model || "gemini-helium",
        promptUsed: systemPrompt,
        sanitizedPayload: data.sanitizedPayload || telemetryPayload,
        insight: data.insight,
      };
      onSaveInsight(newRecord);
      setSelectedId(newRecord.id);
      setActiveTab("insights");
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : "Failed to reach the teaching insights service."
      );
    } finally {
      setGenerating(false);
    }
  };

  const handleAsk = async (e: React.FormEvent) => {
    e.preventDefault();
    const q = questionInput.trim();
    if (!q || asking) return;
    setAsking(true);
    setAskError(null);

    const userMsg: AdvisorMessage = {
      id: `m-u-${Date.now()}`,
      role: "user",
      content: q,
      timestamp: new Date().toISOString(),
    };
    const nextHistory = [...messages, userMsg];
    setMessages(nextHistory);
    setQuestionInput("");

    try {
      const response = await fetch("/api/insights/ask", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          telemetry: telemetryPayload,
          question: q,
          history: nextHistory.slice(-6).map((m) => ({ role: m.role, content: m.content })),
        }),
      });
      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.error || "Unable to get a response from the advisor.");
      }
      setMessages((prev) => [
        ...prev,
        {
          id: `m-a-${Date.now()}`,
          role: "assistant",
          content: data.answer,
          timestamp: data.timestamp || new Date().toISOString(),
        },
      ]);
    } catch (err) {
      setAskError(err instanceof Error ? err.message : "Failed to answer question.");
    } finally {
      setAsking(false);
    }
  };

  const handleSaveRubric = () => {
    if (!selectedInsight || !currentDraft) return;
    onSaveEvaluation({
      insightId: selectedInsight.id,
      ...currentDraft,
      evaluatedAt: new Date().toISOString(),
    });
    setEvalSavedId(selectedInsight.id);
  };

  const rubricAvg = currentDraft
    ? (
        (currentDraft.relevance +
          currentDraft.consistency +
          currentDraft.actionability +
          currentDraft.privacyCompliance) /
        4
      ).toFixed(2)
    : "0.00";

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <div className="text-xs text-slate-500">
            <span>Objective 4</span>
            <span className="mx-2 text-slate-300">·</span>
            <span>Prompt Engineering & Governance Evaluation</span>
            <span className="mx-2 text-slate-300">·</span>
            <span>Anonymized JSON Only</span>
          </div>
          <h1 className="mt-1 text-2xl font-semibold tracking-tight text-slate-900">
            04. Teaching Insights & AI Governance
          </h1>
        </div>

        <button
          type="button"
          onClick={handleGenerate}
          disabled={generating}
          className="inline-flex items-center gap-2 rounded-lg bg-blue-700 px-4 py-2 text-xs font-medium text-white hover:bg-blue-800 disabled:opacity-60 whitespace-nowrap shrink-0 cursor-pointer"
        >
          {generating ? (
            <>
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
              Analyzing telemetry...
            </>
          ) : (
            <>Generate teaching brief</>
          )}
        </button>
      </div>

      {/* Focus Question Input Bar */}
      <div className="flex flex-col gap-3 rounded-xl border border-slate-200 bg-white p-4 sm:flex-row sm:items-center">
        <div className="flex items-center gap-2 text-xs font-medium text-emerald-700 shrink-0">
          <Lock className="h-3.5 w-3.5" />
          Zero PII transmitted
        </div>
        <input
          type="text"
          value={educatorFocus}
          onChange={(e) => setEducatorFocus(e.target.value)}
          placeholder="Optional focus (e.g., How can I prevent the minute 10 dip without shortening lecture content?)"
          className="flex-1 rounded-lg border border-slate-200 bg-slate-50/70 px-3 py-1.5 text-xs text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:bg-white focus:outline-none"
        />
        <div className="flex items-center gap-1 rounded-lg bg-slate-100 p-1 shrink-0 w-fit">
          {(
            [
              { id: "insights", label: "Brief & Rubric" },
              { id: "prompt", label: "Prompt Studio" },
              { id: "payload", label: "Payload Audit" },
            ] as const
          ).map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setActiveTab(t.id)}
              className={`rounded-md px-2.5 py-1 text-xs font-medium whitespace-nowrap shrink-0 cursor-pointer ${
                activeTab === t.id
                  ? "bg-white text-slate-900 shadow-xs"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>
      </div>

      {errorMsg && (
        <div className="flex items-start gap-2.5 rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-xs text-rose-900">
          <AlertCircle className="h-4 w-4 shrink-0 mt-0.5 text-rose-600" />
          <span>{errorMsg}</span>
        </div>
      )}

      {/* TAB 1: Brief & Governance Rubric */}
      {activeTab === "insights" && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <div className="space-y-6 lg:col-span-8">
            {selectedInsight ? (
              <article className="rounded-xl border border-slate-200 bg-white p-5 space-y-5">
                <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-slate-100 pb-3">
                  <div>
                    <h2 className="text-base font-semibold text-slate-900">
                      {selectedInsight.sessionTitle}
                    </h2>
                    <div className="mt-0.5 text-xs text-slate-500">
                      <span>Model: {selectedInsight.model}</span>
                      <span className="mx-2 text-slate-300">·</span>
                      <span>{new Date(selectedInsight.generatedAt).toLocaleString()}</span>
                    </div>
                  </div>
                  {insights.length > 1 && (
                    <select
                      value={selectedInsight.id}
                      onChange={(e) => setSelectedId(e.target.value)}
                      className="rounded-md border border-slate-200 bg-white px-2 py-1 text-xs text-slate-700"
                    >
                      {insights.map((rec, i) => (
                        <option key={rec.id} value={rec.id}>
                          Brief {insights.length - i} ·{" "}
                          {new Date(rec.generatedAt).toLocaleTimeString()}
                        </option>
                      ))}
                    </select>
                  )}
                </div>

                <div>
                  <h3 className="text-xs font-semibold text-slate-500">Executive Summary</h3>
                  <p className="mt-1.5 text-sm leading-relaxed text-slate-800">
                    {selectedInsight.insight.executiveSummary}
                  </p>
                </div>

                <div>
                  <h3 className="text-xs font-semibold text-slate-500">Multimodal Diagnosis</h3>
                  <p className="mt-1.5 text-sm leading-relaxed text-slate-700">
                    {selectedInsight.insight.engagementDiagnosis}
                  </p>
                </div>

                <div>
                  <h3 className="text-xs font-semibold text-slate-500">Observed Attention Patterns</h3>
                  <div className="mt-2 divide-y divide-slate-100 border-y border-slate-100">
                    {selectedInsight.insight.attentionPatterns.map((pat, i) => (
                      <div key={i} className="py-3 grid grid-cols-1 gap-1 sm:grid-cols-12 sm:gap-4">
                        <div className="sm:col-span-3">
                          <div className="font-mono text-xs font-semibold text-slate-900 tabular-nums">
                            {pat.window}
                          </div>
                          <div className="text-[11px] text-slate-500 capitalize">
                            Confidence: {pat.confidence}
                          </div>
                        </div>
                        <div className="sm:col-span-9 space-y-0.5">
                          <div className="text-xs font-medium text-slate-900">
                            {pat.observation}
                          </div>
                          <div className="text-xs text-slate-600">{pat.likelyCause}</div>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                <div>
                  <h3 className="text-xs font-semibold text-slate-500">
                    Actionable Teaching Recommendations
                  </h3>
                  <div className="mt-2 space-y-3">
                    {selectedInsight.insight.recommendations.map((rec, i) => (
                      <div
                        key={i}
                        className="rounded-lg border border-slate-200 bg-slate-50/50 p-3.5"
                      >
                        <div className="flex flex-wrap items-baseline justify-between gap-2">
                          <span className="text-sm font-semibold text-slate-900">{rec.title}</span>
                          <span className="text-[11px] font-medium text-slate-500 capitalize">
                            {rec.priority} priority · {rec.timing}
                          </span>
                        </div>
                        <p className="mt-1 text-xs leading-relaxed text-slate-700">{rec.action}</p>
                        <p className="mt-1.5 text-[11px] text-slate-500">
                          Expected impact: {rec.expectedImpact}
                        </p>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-3 border-t border-slate-100 pt-3 text-xs text-slate-600 sm:grid-cols-2">
                  <div>
                    <span className="font-semibold text-slate-800">Privacy audit: </span>
                    {selectedInsight.insight.privacyAuditNote}
                  </div>
                  <div>
                    <span className="font-semibold text-slate-800">Limitations: </span>
                    {selectedInsight.insight.limitations}
                  </div>
                </div>
              </article>
            ) : (
              <div className="rounded-xl border border-dashed border-slate-300 bg-white p-10 text-center">
                <SlidersHorizontal className="mx-auto h-6 w-6 text-slate-400" />
                <h2 className="mt-3 text-base font-semibold text-slate-900">
                  Ready to synthesize anonymized session metrics
                </h2>
                <p className="mx-auto mt-1.5 max-w-md text-xs leading-relaxed text-slate-500">
                  Click <strong>Generate teaching brief</strong> above to send only aggregate scalar counts and timeline scores (zero student names, frames, or audio) to Gemini. You can inspect the exact payload in the <strong>Payload Audit</strong> tab before sending.
                </p>
              </div>
            )}

            {/* Follow-up Advisor Q&A */}
            <section className="rounded-xl border border-slate-200 bg-white p-5 space-y-4">
              <div>
                <h2 className="text-base font-semibold text-slate-900">
                  Follow-up Telemetry Q&A
                </h2>
                <p className="text-xs text-slate-500">
                  Ask specific questions about the current session trends, grounded strictly in aggregate telemetry.
                </p>
              </div>

              {messages.length > 0 && (
                <div className="max-h-72 space-y-3 overflow-y-auto pr-1">
                  {messages.map((m) => (
                    <div
                      key={m.id}
                      className={`rounded-lg p-3 text-xs leading-relaxed ${
                        m.role === "user"
                          ? "ml-8 bg-blue-50 text-slate-900 border border-blue-100"
                          : "mr-8 bg-slate-50 text-slate-800 border border-slate-200"
                      }`}
                    >
                      <div className="mb-1 text-[10px] font-semibold text-slate-500">
                        {m.role === "user" ? "Educator" : "ClassPulse Advisor"}
                      </div>
                      {m.content}
                    </div>
                  ))}
                </div>
              )}

              {askError && (
                <div className="rounded-md border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-800">
                  {askError}
                </div>
              )}

              <form onSubmit={handleAsk} className="flex items-center gap-2">
                <input
                  type="text"
                  value={questionInput}
                  onChange={(e) => setQuestionInput(e.target.value)}
                  placeholder="Ask e.g. Suggest a 3-minute active recall prompt for this acoustic profile..."
                  className="flex-1 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none"
                />
                <button
                  type="submit"
                  disabled={asking || !questionInput.trim()}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3.5 py-2 text-xs font-medium text-white hover:bg-slate-800 disabled:opacity-50 whitespace-nowrap shrink-0 cursor-pointer"
                >
                  {asking ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Send className="h-3.5 w-3.5" />}
                  Ask
                </button>
              </form>
            </section>
          </div>

          {/* Right Column: AI Ethics & Governance Rubric */}
          <aside className="rounded-xl border border-slate-200 bg-white p-5 lg:col-span-4 h-fit space-y-5">
            <div>
              <h2 className="text-base font-semibold text-slate-900">
                Governance Evaluation Rubric
              </h2>
              <p className="mt-1 text-xs text-slate-500">
                Score each generated teaching brief for relevance, consistency, usefulness, and ethical privacy compliance.
              </p>
            </div>

            {selectedInsight && currentDraft ? (
              <div className="space-y-4">
                <div className="flex items-baseline justify-between rounded-lg bg-slate-50 px-3.5 py-2.5 border border-slate-200">
                  <span className="text-xs font-medium text-slate-600">Mean Rubric Score</span>
                  <span className="font-mono text-lg font-semibold text-slate-900 tabular-nums">
                    {rubricAvg}
                    <span className="text-xs font-normal text-slate-400">/5.00</span>
                  </span>
                </div>

                {RUBRIC_CRITERIA.map((criterion) => (
                  <label key={criterion.key} className="block space-y-1">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-medium text-slate-800">{criterion.label}</span>
                      <span className="font-mono font-semibold text-blue-700 tabular-nums">
                        {currentDraft[criterion.key]}/5
                      </span>
                    </div>
                    <input
                      type="range"
                      min={1}
                      max={5}
                      step={1}
                      value={currentDraft[criterion.key]}
                      onChange={(e) =>
                        updateDraftField(selectedInsight.id, {
                          [criterion.key]: Number(e.target.value),
                        })
                      }
                      className="cp-slider w-full"
                    />
                    <span className="block text-[11px] text-slate-500">
                      {criterion.description}
                    </span>
                  </label>
                ))}

                <label className="block">
                  <span className="mb-1 block text-xs font-medium text-slate-700">
                    Reviewer Notes
                  </span>
                  <textarea
                    rows={3}
                    value={currentDraft.notes}
                    onChange={(e) =>
                      updateDraftField(selectedInsight.id, { notes: e.target.value })
                    }
                    placeholder="Record any bias check observations, unsupported claims, or teaching wins..."
                    className="w-full rounded-lg border border-slate-200 p-2.5 text-xs text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none"
                  />
                </label>

                <button
                  type="button"
                  onClick={handleSaveRubric}
                  className="w-full rounded-lg bg-slate-900 py-2 text-xs font-medium text-white hover:bg-slate-800 cursor-pointer"
                >
                  Save Evaluation Locally
                </button>

                {evalSavedId === selectedInsight.id && (
                  <div className="flex items-center gap-1.5 text-xs font-medium text-emerald-700">
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    Rubric evaluation saved to local storage.
                  </div>
                )}
              </div>
            ) : (
              <div className="rounded-lg border border-dashed border-slate-200 bg-slate-50 p-4 text-xs text-slate-500">
                Generate a teaching brief first to unlock human-in-the-loop rubric scoring.
              </div>
            )}
          </aside>
        </div>
      )}

      {/* TAB 2: Prompt Studio */}
      {activeTab === "prompt" && (
        <section className="rounded-xl border border-slate-200 bg-white p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-base font-semibold text-slate-900">
                System Instruction Prompt Studio
              </h2>
              <p className="text-xs text-slate-500">
                Refine how the teaching insights advisor frames causality, privacy limits, and pedagogical rigor, then regenerate to compare outputs under your rubric.
              </p>
            </div>
            <button
              type="button"
              onClick={() => onChangeSystemPrompt(DEFAULT_SYSTEM_PROMPT)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Restore default prompt
            </button>
          </div>
          <textarea
            rows={10}
            value={systemPrompt}
            onChange={(e) => onChangeSystemPrompt(e.target.value)}
            className="w-full rounded-lg border border-slate-200 bg-slate-50 p-3.5 font-mono text-xs leading-relaxed text-slate-900 focus:border-blue-600 focus:bg-white focus:outline-none"
          />
          <div className="text-xs text-slate-500">
            Changes persist locally in browser storage and apply automatically to the next generated brief.
          </div>
        </section>
      )}

      {/* TAB 3: Payload Privacy Audit */}
      {activeTab === "payload" && (
        <section className="rounded-xl border border-slate-200 bg-white overflow-hidden">
          <div className="border-b border-slate-200 bg-slate-50 px-5 py-3.5">
            <h2 className="text-sm font-semibold text-slate-900">
              Exact Outbound Anonymized JSON Payload
            </h2>
            <p className="text-xs text-slate-500">
              Inspect every single field leaving the browser. Optional seat labels, faces, raw video frames, and raw audio waveforms are physically stripped before transmission.
            </p>
          </div>
          <pre className="max-h-[460px] overflow-auto bg-slate-950 p-4 font-mono text-[11px] leading-relaxed text-emerald-300">
            <code>{JSON.stringify(telemetryPayload, null, 2)}</code>
          </pre>
        </section>
      )}
    </div>
  );
}
