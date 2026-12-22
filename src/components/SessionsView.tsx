import { useState } from "react";
import { BookmarkPlus, Download, Trash2 } from "lucide-react";
import type { StoredSession } from "../types/classroom";
import { downloadTextFile, formatDuration } from "../lib/classroomData";

interface SessionsViewProps {
  sessions: StoredSession[];
  onSaveCurrentSession: (title: string) => void;
  onDeleteSession: (id: string) => void;
  onClearAllData: () => void;
}

export function SessionsView({
  sessions,
  onSaveCurrentSession,
  onDeleteSession,
  onClearAllData,
}: SessionsViewProps) {
  const [newTitle, setNewTitle] = useState("");
  const [compareA, setCompareA] = useState<string>(sessions[0]?.id || "");
  const [compareB, setCompareB] = useState<string>(sessions[1]?.id || sessions[0]?.id || "");
  const [confirmClear, setConfirmClear] = useState(false);

  const sessA = sessions.find((s) => s.id === compareA) || sessions[0] || null;
  const sessB = sessions.find((s) => s.id === compareB) || sessions[1] || null;

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    onSaveCurrentSession(newTitle.trim());
    setNewTitle("");
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <div className="text-xs text-slate-500">
            <span>Objective 5</span>
            <span className="mx-2 text-slate-300">·</span>
            <span>Integrated Offline Storage</span>
            <span className="mx-2 text-slate-300">·</span>
            <span>Browser localStorage</span>
          </div>
          <h1 className="mt-1 text-2xl font-semibold tracking-tight text-slate-900">
            05. Session Archive & Export
          </h1>
        </div>

        <button
          type="button"
          onClick={() =>
            downloadTextFile(
              "classpulse_sessions_export.json",
              JSON.stringify(sessions, null, 2),
              "application/json"
            )
          }
          className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Download className="h-3.5 w-3.5" />
          Export all JSON
        </button>
      </div>

      {/* Save Current Snapshot */}
      <form
        onSubmit={handleSave}
        className="flex flex-col gap-3 rounded-xl border border-slate-200 bg-white p-4 sm:flex-row sm:items-center"
      >
        <input
          type="text"
          value={newTitle}
          onChange={(e) => setNewTitle(e.target.value)}
          placeholder="Snapshot label (e.g., Week 6 Seminar — Post-Breakout)"
          className="flex-1 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:bg-white focus:outline-none"
        />
        <button
          type="submit"
          className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-blue-700 px-4 py-2 text-xs font-medium text-white hover:bg-blue-800 whitespace-nowrap shrink-0 cursor-pointer"
        >
          <BookmarkPlus className="h-3.5 w-3.5" />
          Save current session
        </button>
      </form>

      {/* Side-by-Side Comparison */}
      {sessA && sessB && (
        <section className="rounded-xl border border-slate-200 bg-white p-5 space-y-4">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h2 className="text-base font-semibold text-slate-900">
                Session Comparison Matrix
              </h2>
              <p className="text-xs text-slate-500">
                Compare engagement, acoustic balance, and attendance across offline records.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <select
                value={sessA.id}
                onChange={(e) => setCompareA(e.target.value)}
                className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-800"
              >
                {sessions.map((s) => (
                  <option key={s.id} value={s.id}>
                    A: {s.title}
                  </option>
                ))}
              </select>
              <select
                value={sessB.id}
                onChange={(e) => setCompareB(e.target.value)}
                className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-800"
              >
                {sessions.map((s) => (
                  <option key={s.id} value={s.id}>
                    B: {s.title}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-slate-200 text-slate-500">
                <tr>
                  <th className="py-2 pr-4 font-medium">Metric</th>
                  <th className="py-2 px-4 font-medium text-right">Session A</th>
                  <th className="py-2 px-4 font-medium text-right">Session B</th>
                  <th className="py-2 pl-4 font-medium text-right">Delta (A - B)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 font-mono tabular-nums">
                {[
                  {
                    label: "Composite Engagement",
                    a: sessA.summary.avgEngagement,
                    b: sessB.summary.avgEngagement,
                    unit: "",
                  },
                  {
                    label: "Visual Stability",
                    a: sessA.summary.avgVisual,
                    b: sessB.summary.avgVisual,
                    unit: "",
                  },
                  {
                    label: "Acoustic Score",
                    a: sessA.summary.avgAudio,
                    b: sessB.summary.avgAudio,
                    unit: "",
                  },
                  {
                    label: "Interaction Rhythm",
                    a: sessA.summary.avgInteraction,
                    b: sessB.summary.avgInteraction,
                    unit: "",
                  },
                  {
                    label: "Student Talk Share",
                    a: sessA.audioProfile.studentTalkPct,
                    b: sessB.audioProfile.studentTalkPct,
                    unit: "%",
                  },
                  {
                    label: "Present Participants",
                    a: sessA.summary.presentCount,
                    b: sessB.summary.presentCount,
                    unit: "",
                  },
                ].map((row) => {
                  const diff = row.a - row.b;
                  return (
                    <tr key={row.label}>
                      <td className="py-2.5 pr-4 font-sans text-slate-700">{row.label}</td>
                      <td className="py-2.5 px-4 text-right font-medium text-slate-900">
                        {row.a}
                        {row.unit}
                      </td>
                      <td className="py-2.5 px-4 text-right text-slate-700">
                        {row.b}
                        {row.unit}
                      </td>
                      <td
                        className={`py-2.5 pl-4 text-right font-medium ${
                          diff > 0
                            ? "text-emerald-700"
                            : diff < 0
                            ? "text-amber-700"
                            : "text-slate-400"
                        }`}
                      >
                        {diff > 0 ? `+${diff}` : diff}
                        {row.unit}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {/* Saved Sessions Table */}
      <section className="rounded-xl border border-slate-200 bg-white overflow-hidden">
        <div className="flex items-center justify-between border-b border-slate-200 px-5 py-3.5">
          <h2 className="text-sm font-semibold text-slate-900">
            Stored Offline Records ({sessions.length})
          </h2>
          {confirmClear ? (
            <div className="flex items-center gap-2 text-xs">
              <span className="text-rose-700 font-medium">Clear all local records?</span>
              <button
                type="button"
                onClick={() => {
                  onClearAllData();
                  setConfirmClear(false);
                }}
                className="rounded bg-rose-700 px-2.5 py-1 text-white hover:bg-rose-800 cursor-pointer"
              >
                Confirm
              </button>
              <button
                type="button"
                onClick={() => setConfirmClear(false)}
                className="rounded border border-slate-300 px-2.5 py-1 text-slate-700 hover:bg-slate-50 cursor-pointer"
              >
                Cancel
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => setConfirmClear(true)}
              className="text-xs font-medium text-rose-700 hover:text-rose-800 cursor-pointer"
            >
              Clear local storage
            </button>
          )}
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-slate-200 bg-slate-50/70 text-slate-500">
              <tr>
                <th className="px-5 py-2.5 font-medium">Session Title</th>
                <th className="px-4 py-2.5 font-medium">Course</th>
                <th className="px-4 py-2.5 font-medium">Saved</th>
                <th className="px-4 py-2.5 font-medium text-right">Duration</th>
                <th className="px-4 py-2.5 font-medium text-right">Engagement</th>
                <th className="px-4 py-2.5 font-medium text-right">Attendance</th>
                <th className="px-4 py-2.5 font-medium text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {sessions.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-5 py-8 text-center text-slate-500">
                    No saved sessions yet. Save the current session above to begin tracking trends.
                  </td>
                </tr>
              ) : (
                sessions.map((s) => (
                  <tr key={s.id} className="hover:bg-slate-50/70 transition-colors">
                    <td className="px-5 py-3 font-medium text-slate-900">{s.title}</td>
                    <td className="px-4 py-3 text-slate-600">{s.courseCode}</td>
                    <td className="px-4 py-3 text-slate-500">
                      {new Date(s.savedAt).toLocaleDateString()}
                    </td>
                    <td className="px-4 py-3 text-right font-mono text-slate-600 tabular-nums">
                      {formatDuration(s.durationSec)}
                    </td>
                    <td className="px-4 py-3 text-right font-mono font-semibold text-slate-900 tabular-nums">
                      {s.summary.avgEngagement}/100
                    </td>
                    <td className="px-4 py-3 text-right font-mono text-slate-700 tabular-nums">
                      {s.summary.presentCount}/{s.summary.totalTracked}
                    </td>
                    <td className="px-4 py-3 text-right">
                      <div className="inline-flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() =>
                            downloadTextFile(
                              `${s.courseCode.toLowerCase()}_${s.id}.json`,
                              JSON.stringify(s, null, 2),
                              "application/json"
                            )
                          }
                          className="text-slate-600 hover:text-slate-900 cursor-pointer"
                          title="Download JSON"
                        >
                          <Download className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onDeleteSession(s.id)}
                          className="text-slate-400 hover:text-rose-700 cursor-pointer"
                          title="Delete record"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
