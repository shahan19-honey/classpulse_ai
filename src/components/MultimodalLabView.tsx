import { RotateCcw, Zap } from "lucide-react";
import type {
  AudioSnapshot,
  ClassroomEventInjection,
  FusionWeights,
  TimelinePoint,
} from "../types/classroom";
import { EVENT_INJECTIONS } from "../lib/classroomData";
import { EngagementTimelineChart, MultimodalFlowDiagram } from "./Charts";

interface MultimodalLabViewProps {
  visualScore: number;
  audioScore: number;
  interactionScore: number;
  compositeScore: number;
  weights: FusionWeights;
  onChangeWeights: (next: FusionWeights) => void;
  onResetWeights: () => void;
  onInjectEvent: (event: ClassroomEventInjection) => void;
  activeDetected: number;
  totalTracked: number;
  audio: AudioSnapshot;
  timeline: TimelinePoint[];
  lastEventLabel: string | null;
}

export function MultimodalLabView({
  visualScore,
  audioScore,
  interactionScore,
  compositeScore,
  weights,
  onChangeWeights,
  onResetWeights,
  onInjectEvent,
  activeDetected,
  totalTracked,
  audio,
  timeline,
  lastEventLabel,
}: MultimodalLabViewProps) {
  const sumW = weights.visual + weights.audio + weights.interaction || 1;
  const wv = (weights.visual / sumW).toFixed(2);
  const wa = (weights.audio / sumW).toFixed(2);
  const wi = (weights.interaction / sumW).toFixed(2);

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <div className="text-xs text-slate-500">
            <span>Objective 1</span>
            <span className="mx-2 text-slate-300">·</span>
            <span>Multimodal AI Architecture</span>
            <span className="mx-2 text-slate-300">·</span>
            <span>Generative AI, LLMs, Solution Design</span>
          </div>
          <h1 className="mt-1 text-2xl font-semibold tracking-tight text-slate-900">
            01. Multimodal Signal Fusion Lab
          </h1>
        </div>
        <button
          type="button"
          onClick={onResetWeights}
          className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap shrink-0 cursor-pointer"
        >
          <RotateCcw className="h-3.5 w-3.5" />
          Reset default weights
        </button>
      </div>

      {/* Live Architectural Signal Diagram */}
      <MultimodalFlowDiagram
        visualScore={visualScore}
        audioScore={audioScore}
        interactionScore={interactionScore}
        compositeScore={compositeScore}
        weights={weights}
        activeDetected={activeDetected}
        totalTracked={totalTracked}
        dominantBand={audio.dominantBand}
      />

      {/* Interactive Split: Weight Controls + Event Injection */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <section className="rounded-xl border border-slate-200 bg-white p-5 lg:col-span-5 space-y-5">
          <div>
            <h2 className="text-base font-semibold text-slate-900">Fusion Formula Weights</h2>
            <p className="mt-1 text-xs text-slate-500">
              Adjust how strongly each modality contributes to the composite engagement index. Weights normalize automatically.
            </p>
          </div>

          <div className="rounded-lg border border-slate-200 bg-slate-50 px-3.5 py-2.5 font-mono text-xs text-slate-800 tabular-nums">
            E = {wv}·V({visualScore}) + {wa}·A({audioScore}) + {wi}·I({interactionScore}) ={" "}
            <span className="font-semibold text-blue-700">{compositeScore}</span>
          </div>

          <div className="space-y-4">
            <label className="block">
              <div className="mb-1.5 flex items-center justify-between text-xs">
                <span className="font-medium text-slate-800">Visual Stability (V)</span>
                <span className="font-mono text-slate-600 tabular-nums">
                  {Math.round(Number(wv) * 100)}%
                </span>
              </div>
              <input
                type="range"
                min={0}
                max={100}
                value={Math.round(weights.visual * 100)}
                onChange={(e) =>
                  onChangeWeights({ ...weights, visual: Number(e.target.value) / 100 })
                }
                className="cp-slider w-full"
              />
              <span className="mt-1 block text-[11px] text-slate-500">
                Tracks frame presence ratio and posture movement stability.
              </span>
            </label>

            <label className="block">
              <div className="mb-1.5 flex items-center justify-between text-xs">
                <span className="font-medium text-slate-800">Acoustic Signal (A)</span>
                <span className="font-mono text-slate-600 tabular-nums">
                  {Math.round(Number(wa) * 100)}%
                </span>
              </div>
              <input
                type="range"
                min={0}
                max={100}
                value={Math.round(weights.audio * 100)}
                onChange={(e) =>
                  onChangeWeights({ ...weights, audio: Number(e.target.value) / 100 })
                }
                className="cp-slider w-full"
              />
              <span className="mt-1 block text-[11px] text-slate-500">
                Measures voice-band energy balance without storing speech transcripts.
              </span>
            </label>

            <label className="block">
              <div className="mb-1.5 flex items-center justify-between text-xs">
                <span className="font-medium text-slate-800">Interaction Rhythm (I)</span>
                <span className="font-mono text-slate-600 tabular-nums">
                  {Math.round(Number(wi) * 100)}%
                </span>
              </div>
              <input
                type="range"
                min={0}
                max={100}
                value={Math.round(weights.interaction * 100)}
                onChange={(e) =>
                  onChangeWeights({ ...weights, interaction: Number(e.target.value) / 100 })
                }
                className="cp-slider w-full"
              />
              <span className="mt-1 block text-[11px] text-slate-500">
                Captures speaker turn-taking cadence and Q&A participation bursts.
              </span>
            </label>
          </div>
        </section>

        <section className="rounded-xl border border-slate-200 bg-white p-5 lg:col-span-7 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-base font-semibold text-slate-900">Inject Classroom Events</h2>
              <p className="mt-0.5 text-xs text-slate-500">
                Trigger realistic events to observe how multimodal fusion reacts differently from any single sensor.
              </p>
            </div>
            {lastEventLabel && (
              <span className="font-mono text-xs text-blue-700">Last: {lastEventLabel}</span>
            )}
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            {EVENT_INJECTIONS.map((ev) => (
              <button
                key={ev.id}
                type="button"
                onClick={() => onInjectEvent(ev)}
                className="group rounded-lg border border-slate-200 bg-white p-3.5 text-left transition-colors hover:border-blue-300 hover:bg-blue-50/40 cursor-pointer"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-sm font-medium text-slate-900 group-hover:text-blue-800">
                    {ev.label}
                  </span>
                  <Zap className="h-3.5 w-3.5 text-slate-400 group-hover:text-blue-700 shrink-0" />
                </div>
                <p className="mt-1 text-xs text-slate-500 leading-relaxed">{ev.description}</p>
                <div className="mt-2 font-mono text-[11px] text-slate-600 tabular-nums">
                  V {ev.visualDelta >= 0 ? `+${ev.visualDelta}` : ev.visualDelta} · A{" "}
                  {ev.audioDelta >= 0 ? `+${ev.audioDelta}` : ev.audioDelta} · I{" "}
                  {ev.interactionDelta >= 0 ? `+${ev.interactionDelta}` : ev.interactionDelta}
                </div>
              </button>
            ))}
          </div>

          <div className="pt-2">
            <div className="mb-2 text-xs font-medium text-slate-700">
              Live Effect on Composite Index
            </div>
            <EngagementTimelineChart data={timeline} height={190} showControls={false} />
          </div>
        </section>
      </div>
    </div>
  );
}
