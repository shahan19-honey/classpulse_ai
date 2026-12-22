import { useState } from "react";
import { Check, Code2, Copy, Download, Mic, MicOff } from "lucide-react";
import type {
  AudioSnapshot,
  FusionWeights,
  ParticipantBox,
  ScenarioId,
  SensorMode,
  TimelinePoint,
} from "../types/classroom";
import {
  downloadTextFile,
  generateVertexPythonScript,
  SCENARIO_PRESETS,
} from "../lib/classroomData";
import {
  AcousticBalanceBar,
  AudioSpectrumChart,
  EngagementTimelineChart,
} from "./Charts";

interface EngagementViewProps {
  scenarioId: ScenarioId;
  onSelectScenario: (id: ScenarioId) => void;
  sensorMode: SensorMode;
  onStartLive: () => void;
  onStopLive: () => void;
  audio: AudioSnapshot;
  timeline: TimelinePoint[];
  participants: ParticipantBox[];
  weights: FusionWeights;
}

export function EngagementView({
  scenarioId,
  onSelectScenario,
  sensorMode,
  onStartLive,
  onStopLive,
  audio,
  timeline,
  participants,
  weights,
}: EngagementViewProps) {
  const [showPython, setShowPython] = useState(false);
  const [copied, setCopied] = useState(false);

  const pythonScript = generateVertexPythonScript(weights);

  const rows: Array<"Front" | "Middle" | "Back"> = ["Front", "Middle", "Back"];
  const rowMetrics = rows.map((row) => {
    const group = participants.filter((p) => p.row === row);
    const active = group.filter((p) => p.isDetectedNow).length;
    const avgAtt = group.length
      ? Math.round(group.reduce((s, p) => s + p.attentionScore, 0) / group.length)
      : 0;
    const avgVar = group.length
      ? Math.round(group.reduce((s, p) => s + p.postureVariance, 0) / group.length)
      : 0;
    return { row, count: group.length, active, avgAtt, avgVar };
  });

  const avgEng = timeline.length
    ? Math.round(timeline.reduce((s, p) => s + p.engagement, 0) / timeline.length)
    : 0;
  const minPoint = timeline.reduce(
    (lowest, cur) => (cur.engagement < lowest.engagement ? cur : lowest),
    timeline[0] || { label: "00:00", engagement: 0 }
  );
  const maxPoint = timeline.reduce(
    (highest, cur) => (cur.engagement > highest.engagement ? cur : highest),
    timeline[0] || { label: "00:00", engagement: 0 }
  );

  const handleCopyPython = async () => {
    try {
      await navigator.clipboard.writeText(pythonScript);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      // Ignore clipboard restrictions
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <div className="text-xs text-slate-500">
            <span>Objective 3</span>
            <span className="mx-2 text-slate-300">·</span>
            <span>Visual & Acoustic Pattern Analysis</span>
            <span className="mx-2 text-slate-300">·</span>
            <span>GCP, Vertex AI, Python</span>
          </div>
          <h1 className="mt-1 text-2xl font-semibold tracking-tight text-slate-900">
            03. Engagement & Audio Analytics
          </h1>
        </div>
        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={sensorMode === "live" ? onStopLive : onStartLive}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium whitespace-nowrap shrink-0 cursor-pointer ${
              sensorMode === "live"
                ? "border border-slate-300 bg-white text-slate-900 hover:bg-slate-50"
                : "bg-slate-900 text-white hover:bg-slate-800"
            }`}
          >
            {sensorMode === "live" ? (
              <>
                <MicOff className="h-3.5 w-3.5" />
                Stop live mic
              </>
            ) : (
              <>
                <Mic className="h-3.5 w-3.5" />
                Analyze live mic
              </>
            )}
          </button>
          <button
            type="button"
            onClick={() => setShowPython((v) => !v)}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Code2 className="h-3.5 w-3.5" />
            {showPython ? "Hide Python pipeline" : "Vertex AI Python script"}
          </button>
        </div>
      </div>

      {/* Scenario Switcher */}
      <div className="flex flex-wrap items-center gap-2 rounded-xl border border-slate-200 bg-white p-3">
        <span className="px-1.5 text-xs font-medium text-slate-500 whitespace-nowrap shrink-0">
          Session scenario:
        </span>
        {SCENARIO_PRESETS.map((preset) => (
          <button
            key={preset.id}
            type="button"
            onClick={() => onSelectScenario(preset.id)}
            className={`rounded-md px-3 py-1.5 text-xs font-medium whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
              scenarioId === preset.id
                ? "bg-blue-700 text-white"
                : "bg-slate-100 text-slate-700 hover:bg-slate-200/70"
            }`}
          >
            {preset.label}
          </button>
        ))}
      </div>

      {/* Timeline Card */}
      <section className="rounded-xl border border-slate-200 bg-white p-5">
        <div className="mb-4 flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              Attention Fluctuations Over Time
            </h2>
            <p className="text-xs text-slate-500">
              Toggle individual modalities to inspect how acoustic silence vs. cross-talk correlates with visual stability.
            </p>
          </div>
          <div className="flex items-center gap-4 font-mono text-xs tabular-nums">
            <span className="text-slate-600">
              Mean <strong className="text-slate-900">{avgEng}</strong>
            </span>
            <span className="text-emerald-700">
              Peak {maxPoint.engagement} ({maxPoint.label})
            </span>
            <span className="text-amber-700">
              Low {minPoint.engagement} ({minPoint.label})
            </span>
          </div>
        </div>
        <EngagementTimelineChart data={timeline} height={260} />
      </section>

      {/* Split: Acoustic Processing + Classroom Zone Heatmap */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <section className="rounded-xl border border-slate-200 bg-white p-5 lg:col-span-6 space-y-5">
          <div>
            <h2 className="text-base font-semibold text-slate-900">Audio Signal Processing</h2>
            <p className="text-xs text-slate-500">
              Real-time spectral band distribution and speaker cadence metrics computed locally via Web Audio API.
            </p>
          </div>

          <AudioSpectrumChart
            spectrum={audio.spectrum}
            dominantBand={audio.dominantBand}
            energyDb={audio.avgEnergyDb}
            height={132}
          />

          <div className="border-t border-slate-100 pt-4">
            <div className="mb-2 text-xs font-medium text-slate-700">
              Classroom Acoustic Balance
            </div>
            <AcousticBalanceBar audio={audio} />
          </div>

          <div className="grid grid-cols-3 gap-4 border-t border-slate-100 pt-4 text-xs">
            <div>
              <div className="text-slate-500">RMS Level</div>
              <div className="mt-1 font-mono text-base font-semibold text-slate-900 tabular-nums">
                {audio.rmsLevel.toFixed(2)}
              </div>
            </div>
            <div>
              <div className="text-slate-500">Peak Loudness</div>
              <div className="mt-1 font-mono text-base font-semibold text-slate-900 tabular-nums">
                {audio.peakEnergyDb} dB
              </div>
            </div>
            <div>
              <div className="text-slate-500">Question Turns</div>
              <div className="mt-1 font-mono text-base font-semibold text-slate-900 tabular-nums">
                {audio.questionTurns}
              </div>
            </div>
          </div>
        </section>

        <section className="rounded-xl border border-slate-200 bg-white p-5 lg:col-span-6 space-y-5">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              Spatial Row Attention Distribution
            </h2>
            <p className="text-xs text-slate-500">
              Aggregated posture variance and forward gaze stability grouped by seating row to prevent individual profiling.
            </p>
          </div>

          <div className="space-y-4">
            {rowMetrics.map((rm) => (
              <div key={rm.row} className="space-y-1.5">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-medium text-slate-900">
                    {rm.row} Row{" "}
                    <span className="font-normal text-slate-500">
                      ({rm.active}/{rm.count} active)
                    </span>
                  </span>
                  <span className="font-mono text-slate-700 tabular-nums">
                    Stability {rm.avgAtt} · Movement {rm.avgVar}%
                  </span>
                </div>
                <div className="h-2.5 w-full overflow-hidden rounded-full bg-slate-100">
                  <div
                    className={`h-full rounded-full transition-all duration-300 ${
                      rm.avgAtt >= 78
                        ? "bg-emerald-600"
                        : rm.avgAtt >= 62
                        ? "bg-blue-700"
                        : "bg-amber-600"
                    }`}
                    style={{ width: `${rm.avgAtt}%` }}
                  />
                </div>
              </div>
            ))}
          </div>

          <div className="border-t border-slate-100 pt-4">
            <div className="text-xs font-medium text-slate-700">Signal Interpretation Note</div>
            <p className="mt-1 text-xs leading-relaxed text-slate-600">
              Lower movement scores in back rows can reflect note-taking, laptop focus, or camera angle occlusion rather than disengagement. Always pair spatial metrics with acoustic turn-taking and instructor check-ins.
            </p>
          </div>
        </section>
      </div>

      {/* Expandable GCP / Vertex AI Python Reference Script */}
      {showPython && (
        <section className="rounded-xl border border-slate-200 bg-white overflow-hidden">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 bg-slate-50 px-5 py-3">
            <div>
              <h2 className="text-sm font-semibold text-slate-900">
                classpulse_edge_vertex_pipeline.py
              </h2>
              <p className="text-xs text-slate-500">
                Equivalent Python implementation synced to your current fusion weights ({weights.visual.toFixed(2)} / {weights.audio.toFixed(2)} / {weights.interaction.toFixed(2)}).
              </p>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={handleCopyPython}
                className="inline-flex items-center gap-1.5 rounded-md border border-slate-300 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap shrink-0 cursor-pointer"
              >
                {copied ? <Check className="h-3.5 w-3.5 text-emerald-600" /> : <Copy className="h-3.5 w-3.5" />}
                {copied ? "Copied" : "Copy"}
              </button>
              <button
                type="button"
                onClick={() =>
                  downloadTextFile(
                    "classpulse_edge_vertex_pipeline.py",
                    pythonScript,
                    "text/x-python"
                  )
                }
                className="inline-flex items-center gap-1.5 rounded-md bg-slate-900 px-2.5 py-1 text-xs font-medium text-white hover:bg-slate-800 whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Download className="h-3.5 w-3.5" />
                Download .py
              </button>
            </div>
          </div>
          <pre className="max-h-96 overflow-auto bg-slate-950 p-4 font-mono text-[11px] leading-relaxed text-slate-200">
            <code>{pythonScript}</code>
          </pre>
        </section>
      )}
    </div>
  );
}
