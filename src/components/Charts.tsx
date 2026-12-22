import { useMemo, useState } from "react";
import type { AudioSnapshot, FusionWeights, TimelinePoint } from "../types/classroom";

interface EngagementChartProps {
  data: TimelinePoint[];
  height?: number;
  showControls?: boolean;
}

export function EngagementTimelineChart({
  data,
  height = 240,
  showControls = true,
}: EngagementChartProps) {
  const [hoverIdx, setHoverIdx] = useState<number | null>(null);
  const [visibleSeries, setVisibleSeries] = useState({
    engagement: true,
    visual: true,
    audio: true,
    interaction: false,
  });

  const width = 760;
  const pad = { top: 20, right: 20, bottom: 32, left: 38 };
  const plotW = width - pad.left - pad.right;
  const plotH = height - pad.top - pad.bottom;

  const { xPos, yPos, paths, areaPath, events } = useMemo(() => {
    const safeData = data.length > 0 ? data : [{ minute: 0, label: "00:00", engagement: 0, visual: 0, audio: 0, interaction: 0, activeRatio: 0, energyDb: -40 }];
    const maxIdx = Math.max(1, safeData.length - 1);
    const xFn = (i: number) => pad.left + (i / maxIdx) * plotW;
    const yFn = (val: number) => pad.top + plotH - (Math.max(0, Math.min(100, val)) / 100) * plotH;

    const lineFor = (key: "engagement" | "visual" | "audio" | "interaction") =>
      safeData
        .map((d, i) => `${i === 0 ? "M" : "L"}${xFn(i).toFixed(1)},${yFn(d[key]).toFixed(1)}`)
        .join(" ");

    const engLine = lineFor("engagement");
    const engArea = `${engLine} L${xFn(safeData.length - 1).toFixed(1)},${(pad.top + plotH).toFixed(1)} L${xFn(0).toFixed(1)},${(pad.top + plotH).toFixed(1)} Z`;

    const evs = safeData
      .map((d, i) => ({ idx: i, point: d }))
      .filter((item) => Boolean(item.point.event));

    return {
      xPos: xFn,
      yPos: yFn,
      paths: {
        engagement: engLine,
        visual: lineFor("visual"),
        audio: lineFor("audio"),
        interaction: lineFor("interaction"),
      },
      areaPath: engArea,
      events: evs,
    };
  }, [data, plotH, plotW, pad.left, pad.top]);

  const activePoint = hoverIdx !== null && data[hoverIdx] ? data[hoverIdx] : null;

  const toggleSeries = (key: keyof typeof visibleSeries) => {
    setVisibleSeries((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  return (
    <div className="w-full">
      {showControls && (
        <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            {(
              [
                { key: "engagement", label: "Composite", swatch: "bg-blue-700" },
                { key: "visual", label: "Visual", swatch: "bg-emerald-600" },
                { key: "audio", label: "Audio", swatch: "bg-amber-600" },
                { key: "interaction", label: "Interaction", swatch: "bg-slate-600" },
              ] as const
            ).map((item) => {
              const on = visibleSeries[item.key];
              return (
                <button
                  key={item.key}
                  type="button"
                  onClick={() => toggleSeries(item.key)}
                  className={`inline-flex items-center gap-2 rounded-md border px-2.5 py-1 text-xs font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                    on
                      ? "border-slate-300 bg-white text-slate-900"
                      : "border-transparent bg-slate-100 text-slate-500 hover:text-slate-700"
                  }`}
                >
                  <span className={`h-2 w-2 rounded-full ${on ? item.swatch : "bg-slate-300"}`} />
                  {item.label}
                </button>
              );
            })}
          </div>
          {activePoint ? (
            <div className="flex items-center gap-3 font-mono text-xs text-slate-700 tabular-nums">
              <span className="font-semibold text-slate-900">{activePoint.label}</span>
              <span>Eng {activePoint.engagement}</span>
              <span className="text-slate-300">|</span>
              <span>Vis {activePoint.visual}</span>
              <span className="text-slate-300">|</span>
              <span>Aud {activePoint.audio}</span>
              <span className="text-slate-300">|</span>
              <span>Int {activePoint.interaction}</span>
            </div>
          ) : (
            <span className="text-xs text-slate-500">Hover timeline to inspect exact window metrics</span>
          )}
        </div>
      )}

      <div className="relative w-full overflow-hidden rounded-lg border border-slate-200 bg-white">
        <svg
          viewBox={`0 0 ${width} ${height}`}
          className="block w-full h-auto"
          onMouseLeave={() => setHoverIdx(null)}
          onMouseMove={(e) => {
            if (data.length === 0) return;
            const rect = e.currentTarget.getBoundingClientRect();
            const relX = ((e.clientX - rect.left) / rect.width) * width - pad.left;
            const ratio = Math.max(0, Math.min(1, relX / plotW));
            const idx = Math.round(ratio * Math.max(0, data.length - 1));
            setHoverIdx(idx);
          }}
        >
          <defs>
            <linearGradient id="cpEngFill" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#1d4ed8" stopOpacity="0.14" />
              <stop offset="100%" stopColor="#1d4ed8" stopOpacity="0.01" />
            </linearGradient>
          </defs>

          {/* Horizontal Grid */}
          {[0, 25, 50, 75, 100].map((tick) => {
            const y = yPos(tick);
            return (
              <g key={tick}>
                <line
                  x1={pad.left}
                  x2={width - pad.right}
                  y1={y}
                  y2={y}
                  stroke="#e2e8f0"
                  strokeWidth="1"
                  strokeDasharray={tick === 0 ? undefined : "3 4"}
                />
                <text
                  x={pad.left - 8}
                  y={y + 4}
                  textAnchor="end"
                  className="fill-slate-400 font-mono text-[10px]"
                >
                  {tick}
                </text>
              </g>
            );
          })}

          {/* Event markers */}
          {events.map(({ idx, point }) => {
            const ex = xPos(idx);
            return (
              <g key={idx}>
                <line
                  x1={ex}
                  x2={ex}
                  y1={pad.top}
                  y2={pad.top + plotH}
                  stroke="#cbd5e1"
                  strokeWidth="1"
                  strokeDasharray="2 3"
                />
                <circle cx={ex} cy={pad.top + 4} r="3" fill="#475569" />
                <title>{`${point.label} — ${point.event}`}</title>
              </g>
            );
          })}

          {/* Composite Area & Series Lines */}
          {visibleSeries.engagement && (
            <>
              <path d={areaPath} fill="url(#cpEngFill)" />
              <path
                d={paths.engagement}
                fill="none"
                stroke="#1d4ed8"
                strokeWidth="2.2"
                strokeLinejoin="round"
                strokeLinecap="round"
              />
            </>
          )}
          {visibleSeries.visual && (
            <path
              d={paths.visual}
              fill="none"
              stroke="#059669"
              strokeWidth="1.5"
              strokeLinejoin="round"
              strokeLinecap="round"
              opacity="0.85"
            />
          )}
          {visibleSeries.audio && (
            <path
              d={paths.audio}
              fill="none"
              stroke="#d97706"
              strokeWidth="1.5"
              strokeLinejoin="round"
              strokeLinecap="round"
              opacity="0.85"
            />
          )}
          {visibleSeries.interaction && (
            <path
              d={paths.interaction}
              fill="none"
              stroke="#475569"
              strokeWidth="1.4"
              strokeDasharray="4 3"
              strokeLinejoin="round"
            />
          )}

          {/* X-Axis Labels */}
          {data.map((d, i) => {
            const stride = data.length > 18 ? 4 : data.length > 10 ? 3 : 1;
            if (i % stride !== 0 && i !== data.length - 1) return null;
            return (
              <text
                key={`${d.label}-${i}`}
                x={xPos(i)}
                y={height - 10}
                textAnchor="middle"
                className="fill-slate-400 font-mono text-[10px]"
              >
                {d.label}
              </text>
            );
          })}

          {/* Hover Crosshair */}
          {hoverIdx !== null && activePoint && (
            <g>
              <line
                x1={xPos(hoverIdx)}
                x2={xPos(hoverIdx)}
                y1={pad.top}
                y2={pad.top + plotH}
                stroke="#1d4ed8"
                strokeWidth="1"
                opacity="0.55"
              />
              {visibleSeries.engagement && (
                <circle
                  cx={xPos(hoverIdx)}
                  cy={yPos(activePoint.engagement)}
                  r="4"
                  fill="#1d4ed8"
                  stroke="#ffffff"
                  strokeWidth="1.5"
                />
              )}
              {visibleSeries.visual && (
                <circle
                  cx={xPos(hoverIdx)}
                  cy={yPos(activePoint.visual)}
                  r="3"
                  fill="#059669"
                  stroke="#ffffff"
                  strokeWidth="1.2"
                />
              )}
              {visibleSeries.audio && (
                <circle
                  cx={xPos(hoverIdx)}
                  cy={yPos(activePoint.audio)}
                  r="3"
                  fill="#d97706"
                  stroke="#ffffff"
                  strokeWidth="1.2"
                />
              )}
            </g>
          )}
        </svg>
        {activePoint?.event && (
          <div className="border-t border-slate-100 bg-slate-50 px-3 py-1.5 text-xs text-slate-700">
            <span className="font-mono font-medium text-slate-900">{activePoint.label}</span>
            <span className="mx-2 text-slate-300">·</span>
            <span>{activePoint.event}</span>
          </div>
        )}
      </div>
    </div>
  );
}

export function AudioSpectrumChart({
  spectrum,
  dominantBand,
  energyDb,
  height = 110,
}: {
  spectrum: number[];
  dominantBand: AudioSnapshot["dominantBand"];
  energyDb: number;
  height?: number;
}) {
  return (
    <div className="w-full">
      <div className="mb-2 flex items-center justify-between text-xs">
        <span className="font-medium text-slate-700">Frequency Energy Bands (Local FFT)</span>
        <span className="font-mono text-slate-600 tabular-nums">
          {dominantBand} · {energyDb} dB
        </span>
      </div>
      <div
        className="flex items-end gap-1 rounded-lg border border-slate-200 bg-slate-50/70 px-3 py-2.5"
        style={{ height }}
      >
        {spectrum.map((bin, idx) => {
          const pct = Math.max(8, Math.min(100, Math.round(bin * 100)));
          const barColor =
            dominantBand === "Cross-talk" && idx > 13
              ? "bg-amber-600"
              : idx >= 4 && idx <= 15
              ? "bg-blue-700"
              : "bg-slate-400";
          return (
            <div
              key={idx}
              className={`flex-1 rounded-t-sm transition-transform duration-150 origin-bottom ${barColor}`}
              style={{
                height: `${pct}%`,
                opacity: 0.35 + bin * 0.65,
              }}
              aria-hidden="true"
            />
          );
        })}
      </div>
      <div className="mt-1.5 flex justify-between font-mono text-[10px] text-slate-400">
        <span>80 Hz</span>
        <span>Voice Band (300–3.4 kHz)</span>
        <span>8 kHz</span>
      </div>
    </div>
  );
}

export function AcousticBalanceBar({ audio }: { audio: AudioSnapshot }) {
  const total =
    audio.teacherTalkPct + audio.studentTalkPct + audio.silencePct + audio.crossTalkPct || 100;
  const segments = [
    { label: "Instructor", pct: Math.round((audio.teacherTalkPct / total) * 100), color: "bg-blue-700" },
    { label: "Students", pct: Math.round((audio.studentTalkPct / total) * 100), color: "bg-emerald-600" },
    { label: "Silence", pct: Math.round((audio.silencePct / total) * 100), color: "bg-slate-300" },
    { label: "Cross-talk", pct: Math.round((audio.crossTalkPct / total) * 100), color: "bg-amber-600" },
  ];

  return (
    <div className="w-full space-y-2.5">
      <div className="flex h-3 w-full overflow-hidden rounded-full bg-slate-100">
        {segments.map((seg) => (
          <div
            key={seg.label}
            className={`${seg.color} transition-all duration-300`}
            style={{ width: `${seg.pct}%` }}
            title={`${seg.label}: ${seg.pct}%`}
          />
        ))}
      </div>
      <div className="grid grid-cols-2 gap-x-4 gap-y-1.5 sm:grid-cols-4">
        {segments.map((seg) => (
          <div key={seg.label} className="flex items-center justify-between text-xs">
            <span className="flex items-center gap-1.5 text-slate-600">
              <span className={`h-2 w-2 rounded-full ${seg.color}`} />
              {seg.label}
            </span>
            <span className="font-mono font-medium text-slate-900 tabular-nums">{seg.pct}%</span>
          </div>
        ))}
      </div>
    </div>
  );
}

export function MultimodalFlowDiagram({
  visualScore,
  audioScore,
  interactionScore,
  compositeScore,
  weights,
  activeDetected,
  totalTracked,
  dominantBand,
}: {
  visualScore: number;
  audioScore: number;
  interactionScore: number;
  compositeScore: number;
  weights: FusionWeights;
  activeDetected: number;
  totalTracked: number;
  dominantBand: string;
}) {
  const normTotal = weights.visual + weights.audio + weights.interaction || 1;
  const wv = Math.round((weights.visual / normTotal) * 100);
  const wa = Math.round((weights.audio / normTotal) * 100);
  const wi = Math.round((weights.interaction / normTotal) * 100);

  return (
    <div className="w-full overflow-x-auto rounded-lg border border-slate-200 bg-white p-4">
      <svg viewBox="0 0 820 270" className="w-full min-w-[680px] h-auto">
        <defs>
          <marker
            id="arrowFlow"
            viewBox="0 0 10 10"
            refX="8"
            refY="5"
            markerWidth="6"
            markerHeight="6"
            orient="auto-start-reverse"
          >
            <path d="M 0 1 L 8 5 L 0 9 z" fill="#94a3b8" />
          </marker>
        </defs>

        {/* Connection lines */}
        <path d="M 195 55 C 245 55, 250 135, 310 135" fill="none" stroke="#059669" strokeWidth="1.8" markerEnd="url(#arrowFlow)" />
        <path d="M 195 135 L 310 135" fill="none" stroke="#d97706" strokeWidth="1.8" markerEnd="url(#arrowFlow)" />
        <path d="M 195 215 C 245 215, 250 135, 310 135" fill="none" stroke="#475569" strokeWidth="1.8" markerEnd="url(#arrowFlow)" />

        <line x1="485" y1="135" x2="530" y2="135" stroke="#1d4ed8" strokeWidth="1.8" markerEnd="url(#arrowFlow)" />
        <line x1="635" y1="135" x2="670" y2="135" stroke="#1d4ed8" strokeWidth="1.8" markerEnd="url(#arrowFlow)" />

        {/* Local boundary enclosure */}
        <rect
          x="10"
          y="10"
          width="488"
          height="250"
          rx="10"
          fill="#f8fafc"
          stroke="#cbd5e1"
          strokeDasharray="5 4"
        />
        <text x="24" y="29" className="fill-slate-500 font-mono text-[10px] font-medium">
          ON-DEVICE PROCESSING BOUNDARY (RAW MEDIA DISCARDED IN MEMORY)
        </text>

        {/* Vision Node */}
        <rect x="25" y="38" width="170" height="54" rx="8" fill="#ffffff" stroke="#e2e8f0" />
        <text x="39" y="59" className="fill-slate-900 text-[12px] font-semibold">Computer Vision</text>
        <text x="39" y="77" className="fill-slate-500 font-mono text-[10px]">
          {activeDetected}/{totalTracked} in frame · Score {visualScore}
        </text>
        <text x="225" y="64" className="fill-emerald-700 font-mono text-[10px] font-semibold">w={wv}%</text>

        {/* Audio Node */}
        <rect x="25" y="108" width="170" height="54" rx="8" fill="#ffffff" stroke="#e2e8f0" />
        <text x="39" y="129" className="fill-slate-900 text-[12px] font-semibold">Acoustic Signal FFT</text>
        <text x="39" y="147" className="fill-slate-500 font-mono text-[10px]">
          {dominantBand} · Score {audioScore}
        </text>
        <text x="225" y="128" className="fill-amber-700 font-mono text-[10px] font-semibold">w={wa}%</text>

        {/* Interaction Node */}
        <rect x="25" y="178" width="170" height="54" rx="8" fill="#ffffff" stroke="#e2e8f0" />
        <text x="39" y="199" className="fill-slate-900 text-[12px] font-semibold">Interaction Rhythm</text>
        <text x="39" y="217" className="fill-slate-500 font-mono text-[10px]">
          Turn-taking · Score {interactionScore}
        </text>
        <text x="225" y="206" className="fill-slate-700 font-mono text-[10px] font-semibold">w={wi}%</text>

        {/* Fusion Engine Node */}
        <rect x="315" y="88" width="170" height="94" rx="8" fill="#eff6ff" stroke="#93c5fd" />
        <text x="400" y="116" textAnchor="middle" className="fill-blue-900 text-[12px] font-semibold">
          Weighted Signal Fusion
        </text>
        <text x="400" y="146" textAnchor="middle" className="fill-blue-700 font-mono text-[26px] font-semibold">
          {compositeScore}
        </text>
        <text x="400" y="166" textAnchor="middle" className="fill-blue-700/80 font-mono text-[10px]">
          Composite Index / 100
        </text>

        {/* Privacy Gate */}
        <rect x="532" y="96" width="102" height="78" rx="8" fill="#ffffff" stroke="#cbd5e1" />
        <text x="583" y="124" textAnchor="middle" className="fill-slate-900 text-[11px] font-semibold">
          Privacy Gate
        </text>
        <text x="583" y="142" textAnchor="middle" className="fill-slate-500 font-mono text-[9.5px]">
          Zero PII / Video
        </text>
        <text x="583" y="157" textAnchor="middle" className="fill-emerald-700 font-mono text-[9.5px]">
          JSON Scalars Only
        </text>

        {/* Insights Agent */}
        <rect x="672" y="96" width="136" height="78" rx="8" fill="#0f172a" stroke="#0f172a" />
        <text x="740" y="124" textAnchor="middle" className="fill-white text-[12px] font-semibold">
          Teaching Agent
        </text>
        <text x="740" y="142" textAnchor="middle" className="fill-slate-300 font-mono text-[9.5px]">
          LLM Reasoning
        </text>
        <text x="740" y="158" textAnchor="middle" className="fill-blue-300 font-mono text-[9.5px]">
          Rubric Evaluated
        </text>
      </svg>
    </div>
  );
}
