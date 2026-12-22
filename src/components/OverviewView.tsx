import { ArrowRight, Download, ShieldCheck, Users } from "lucide-react";
import type {
  AudioSnapshot,
  FusionWeights,
  InsightRecord,
  NavView,
  ParticipantBox,
  SensorMode,
  TimelinePoint,
} from "../types/classroom";
import { computeAttendanceStatus, formatDuration } from "../lib/classroomData";
import { AcousticBalanceBar, AudioSpectrumChart, EngagementTimelineChart } from "./Charts";

interface OverviewViewProps {
  sessionTitle: string;
  courseCode: string;
  scenarioLabel: string;
  sensorMode: SensorMode;
  elapsedSec: number;
  isRunning: boolean;
  participants: ParticipantBox[];
  thresholdPct: number;
  timeline: TimelinePoint[];
  audio: AudioSnapshot;
  weights: FusionWeights;
  compositeScore: number;
  visualScore: number;
  audioScore: number;
  interactionScore: number;
  latestInsight: InsightRecord | null;
  onNavigate: (view: NavView) => void;
  onExportCsv: () => void;
}

export function OverviewView({
  sessionTitle,
  courseCode,
  scenarioLabel,
  sensorMode,
  elapsedSec,
  isRunning,
  participants,
  thresholdPct,
  timeline,
  audio,
  weights,
  compositeScore,
  visualScore,
  audioScore,
  interactionScore,
  latestInsight,
  onNavigate,
  onExportCsv,
}: OverviewViewProps) {
  const presentCount = participants.filter(
    (p) => computeAttendanceStatus(p.dwellSec, elapsedSec, thresholdPct) === "present"
  ).length;
  const partialCount = participants.filter(
    (p) => computeAttendanceStatus(p.dwellSec, elapsedSec, thresholdPct) === "partial"
  ).length;
  const absentCount = participants.length - presentCount - partialCount;
  const detectedNow = participants.filter((p) => p.isDetectedNow).length;

  const prevScore = timeline.length >= 2 ? timeline[timeline.length - 2].engagement : compositeScore;
  const delta = compositeScore - prevScore;
  const normW = weights.visual + weights.audio + weights.interaction || 1;

  return (
    <div className="space-y-6">
      {/* Header Row */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <div className="text-xs text-slate-500">
            <span>{courseCode}</span>
            <span className="mx-2 text-slate-300">·</span>
            <span>{scenarioLabel}</span>
            <span className="mx-2 text-slate-300">·</span>
            <span>{sensorMode === "live" ? "Local camera & mic" : "Simulated session"}</span>
            <span className="mx-2 text-slate-300">·</span>
            <span>{isRunning ? "Recording telemetry" : "Paused"}</span>
          </div>
          <h1 className="mt-1 text-2xl font-semibold tracking-tight text-slate-900">
            {sessionTitle}
          </h1>
        </div>
        <div className="flex items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={onExportCsv}
            className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Download className="h-3.5 w-3.5" />
            Export CSV
          </button>
          <button
            type="button"
            onClick={() => onNavigate("insights")}
            className="inline-flex items-center gap-2 rounded-lg bg-blue-700 px-3.5 py-2 text-xs font-medium text-white hover:bg-blue-800 whitespace-nowrap shrink-0 cursor-pointer"
          >
            Generate Insights
            <ArrowRight className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      {/* 4-Column KPI Strip */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <div className="text-xs font-medium text-slate-500">Composite Engagement</div>
          <div className="mt-2 flex items-baseline justify-between gap-2">
            <span className="font-mono text-2xl font-semibold text-slate-900 tabular-nums">
              {compositeScore}
              <span className="text-sm font-normal text-slate-400">/100</span>
            </span>
            <span
              className={`font-mono text-xs font-medium tabular-nums ${
                delta > 0 ? "text-emerald-700" : delta < 0 ? "text-amber-700" : "text-slate-500"
              }`}
            >
              {delta > 0 ? `+${delta}` : delta} vs prev window
            </span>
          </div>
          <div className="mt-2 text-xs text-slate-500 tabular-nums">
            Weights: {Math.round((weights.visual / normW) * 100)}% V ·{" "}
            {Math.round((weights.audio / normW) * 100)}% A ·{" "}
            {Math.round((weights.interaction / normW) * 100)}% I
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <div className="text-xs font-medium text-slate-500">Verified Attendance</div>
          <div className="mt-2 flex items-baseline justify-between gap-2">
            <span className="font-mono text-2xl font-semibold text-slate-900 tabular-nums">
              {presentCount}
              <span className="text-sm font-normal text-slate-400">/{participants.length}</span>
            </span>
            <span className="font-mono text-xs text-slate-600 tabular-nums">
              {detectedNow} in frame
            </span>
          </div>
          <div className="mt-2 text-xs text-slate-500 tabular-nums">
            {partialCount} partial · {absentCount} absent · {thresholdPct}% rule
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <div className="text-xs font-medium text-slate-500">Acoustic Balance</div>
          <div className="mt-2 flex items-baseline justify-between gap-2">
            <span className="font-mono text-2xl font-semibold text-slate-900 tabular-nums">
              {audio.studentTalkPct}%
            </span>
            <span className="text-xs font-medium text-slate-600">{audio.dominantBand}</span>
          </div>
          <div className="mt-2 text-xs text-slate-500 tabular-nums">
            Student share · {audio.questionTurns} turn shifts · {audio.avgEnergyDb} dB
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <div className="text-xs font-medium text-slate-500">Session Elapsed</div>
          <div className="mt-2 flex items-baseline justify-between gap-2">
            <span className="font-mono text-2xl font-semibold text-slate-900 tabular-nums">
              {formatDuration(elapsedSec)}
            </span>
            <span className="inline-flex items-center gap-1 text-xs font-medium text-emerald-700">
              <ShieldCheck className="h-3.5 w-3.5" />
              Local only
            </span>
          </div>
          <div className="mt-2 text-xs text-slate-500">
            Zero raw frames or audio persisted
          </div>
        </div>
      </div>

      {/* Main Analytics Split */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <section className="rounded-xl border border-slate-200 bg-white p-5 lg:col-span-8">
          <div className="mb-4 flex items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-semibold text-slate-900">
                Multimodal Engagement Timeline
              </h2>
              <p className="text-xs text-slate-500">
                Synchronized visual stability ({visualScore}), acoustic activity ({audioScore}), and interaction rhythm ({interactionScore}).
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate("multimodal")}
              className="text-xs font-medium text-blue-700 hover:text-blue-800 whitespace-nowrap shrink-0 cursor-pointer"
            >
              Adjust weights
            </button>
          </div>
          <EngagementTimelineChart data={timeline} height={240} />
        </section>

        <section className="flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-5 lg:col-span-4">
          <div>
            <div className="mb-4 flex items-center justify-between gap-2">
              <h2 className="text-base font-semibold text-slate-900">Acoustic Signal Profile</h2>
              <button
                type="button"
                onClick={() => onNavigate("engagement")}
                className="text-xs font-medium text-blue-700 hover:text-blue-800 whitespace-nowrap shrink-0 cursor-pointer"
              >
                Inspect
              </button>
            </div>
            <AudioSpectrumChart
              spectrum={audio.spectrum}
              dominantBand={audio.dominantBand}
              energyDb={audio.avgEnergyDb}
              height={118}
            />
            <div className="mt-5">
              <div className="mb-2 text-xs font-medium text-slate-700">Talk-Time Distribution</div>
              <AcousticBalanceBar audio={audio} />
            </div>
          </div>

          <div className="mt-5 border-t border-slate-100 pt-3.5 text-xs text-slate-500">
            Audio is transformed into RMS loudness and frequency bands in memory; speech is never transcribed or stored.
          </div>
        </section>
      </div>

      {/* Bottom Split: Latest Teaching Insight + Curriculum Roadmap */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <section className="rounded-xl border border-slate-200 bg-white p-5 lg:col-span-6">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-base font-semibold text-slate-900">Latest Teaching Brief</h2>
            <button
              type="button"
              onClick={() => onNavigate("insights")}
              className="text-xs font-medium text-blue-700 hover:text-blue-800 whitespace-nowrap shrink-0 cursor-pointer"
            >
              Open studio
            </button>
          </div>
          {latestInsight ? (
            <div className="mt-3 space-y-3">
              <div className="text-xs text-slate-500">
                <span>Model: {latestInsight.model}</span>
                <span className="mx-2 text-slate-300">·</span>
                <span>{new Date(latestInsight.generatedAt).toLocaleTimeString()}</span>
                {latestInsight.evaluation && (
                  <>
                    <span className="mx-2 text-slate-300">·</span>
                    <span>
                      Evaluated{" "}
                      {(
                        (latestInsight.evaluation.relevance +
                          latestInsight.evaluation.consistency +
                          latestInsight.evaluation.actionability +
                          latestInsight.evaluation.privacyCompliance) /
                        4
                      ).toFixed(1)}
                      /5
                    </span>
                  </>
                )}
              </div>
              <p className="text-sm leading-relaxed text-slate-700">
                {latestInsight.insight.executiveSummary}
              </p>
              <div className="border-t border-slate-100 pt-3">
                <div className="text-xs font-medium text-slate-500">Top Recommendation</div>
                <p className="mt-1 text-sm font-medium text-slate-900">
                  {latestInsight.insight.recommendations[0]?.title}
                </p>
                <p className="mt-0.5 text-xs text-slate-600">
                  {latestInsight.insight.recommendations[0]?.action}
                </p>
              </div>
            </div>
          ) : (
            <div className="mt-4 rounded-lg border border-dashed border-slate-200 bg-slate-50/60 p-5 text-center">
              <Users className="mx-auto h-5 w-5 text-slate-400" />
              <p className="mt-2 text-sm font-medium text-slate-800">
                No teaching brief generated yet
              </p>
              <p className="mt-1 text-xs text-slate-500">
                Send only anonymized aggregate metrics to the teaching insights agent to diagnose attention shifts and evaluate recommendations.
              </p>
              <button
                type="button"
                onClick={() => onNavigate("insights")}
                className="mt-3.5 inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3.5 py-1.5 text-xs font-medium text-white hover:bg-slate-800 whitespace-nowrap shrink-0 cursor-pointer"
              >
                Run Insights Agent
              </button>
            </div>
          )}
        </section>

        <section className="rounded-xl border border-slate-200 bg-white p-5 lg:col-span-6">
          <h2 className="text-base font-semibold text-slate-900">Course Curriculum Modules</h2>
          <p className="mt-0.5 text-xs text-slate-500">
            Jump directly to any objective implemented in this workspace.
          </p>
          <div className="mt-4 divide-y divide-slate-100">
            {[
              {
                num: "01",
                title: "Multimodal Signal Fusion Lab",
                skills: "LLMs · Solution Design",
                target: "multimodal" as NavView,
              },
              {
                num: "02",
                title: "Automated Attendance Tracking",
                skills: "Vision Detection · Presence Logic",
                target: "attendance" as NavView,
              },
              {
                num: "03",
                title: "Engagement & Acoustic Analytics",
                skills: "Audio FFT · Vertex AI Python Export",
                target: "engagement" as NavView,
              },
              {
                num: "04",
                title: "Insights Studio & AI Governance",
                skills: "Prompt Engineering · Rubric Evaluation",
                target: "insights" as NavView,
              },
              {
                num: "05",
                title: "Offline Session Archive & Export",
                skills: "Local Storage · Comparison Reports",
                target: "sessions" as NavView,
              },
            ].map((item) => (
              <button
                key={item.num}
                type="button"
                onClick={() => onNavigate(item.target)}
                className="flex w-full items-center justify-between gap-4 py-2.5 text-left transition-colors hover:bg-slate-50 px-2 -mx-2 rounded-md cursor-pointer"
              >
                <div className="flex items-baseline gap-3 min-w-0">
                  <span className="font-mono text-xs text-slate-400 tabular-nums">{item.num}.</span>
                  <div className="min-w-0">
                    <div className="text-sm font-medium text-slate-900 truncate">{item.title}</div>
                    <div className="text-xs text-slate-500 truncate">{item.skills}</div>
                  </div>
                </div>
                <ArrowRight className="h-3.5 w-3.5 text-slate-400 shrink-0" />
              </button>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
}
