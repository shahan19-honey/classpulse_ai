import { useState, type RefObject } from "react";
import {
  Camera,
  CameraOff,
  CheckCircle2,
  Clock,
  Download,
  Eye,
  EyeOff,
  Search,
  UserX,
} from "lucide-react";
import type { AttendanceStatus, ParticipantBox, SensorMode } from "../types/classroom";
import type { LiveSensorMetrics } from "../hooks/useLocalSensors";
import {
  CLASSROOM_SIM_IMAGE,
  computeAttendanceStatus,
  formatDuration,
} from "../lib/classroomData";

interface AttendanceViewProps {
  sensorMode: SensorMode;
  onStartLive: () => void;
  onStopLive: () => void;
  videoRef: RefObject<HTMLVideoElement | null>;
  liveMetrics: LiveSensorMetrics;
  participants: ParticipantBox[];
  onToggleParticipant: (id: string) => void;
  elapsedSec: number;
  thresholdPct: number;
  onChangeThreshold: (pct: number) => void;
  seatLabels: Record<string, string>;
  onUpdateSeatLabel: (anonymousCode: string, label: string) => void;
  onExportCsv: () => void;
}

export function AttendanceView({
  sensorMode,
  onStartLive,
  onStopLive,
  videoRef,
  liveMetrics,
  participants,
  onToggleParticipant,
  elapsedSec,
  thresholdPct,
  onChangeThreshold,
  seatLabels,
  onUpdateSeatLabel,
  onExportCsv,
}: AttendanceViewProps) {
  const [privacyBlur, setPrivacyBlur] = useState(true);
  const [showBoxes, setShowBoxes] = useState(true);
  const [statusFilter, setStatusFilter] = useState<"all" | AttendanceStatus>("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [imgFailed, setImgFailed] = useState(false);

  const enriched = participants.map((p) => {
    const pct = elapsedSec > 0 ? Math.min(100, Math.round((p.dwellSec / elapsedSec) * 100)) : 0;
    const status = computeAttendanceStatus(p.dwellSec, elapsedSec, thresholdPct);
    const localLabel = seatLabels[p.anonymousCode] || "";
    return { ...p, pct, status, localLabel };
  });

  const filtered = enriched.filter((p) => {
    if (statusFilter !== "all" && p.status !== statusFilter) return false;
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      return (
        p.anonymousCode.toLowerCase().includes(q) ||
        p.row.toLowerCase().includes(q) ||
        p.localLabel.toLowerCase().includes(q)
      );
    }
    return true;
  });

  const counts = {
    present: enriched.filter((p) => p.status === "present").length,
    partial: enriched.filter((p) => p.status === "partial").length,
    absent: enriched.filter((p) => p.status === "absent").length,
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <div className="text-xs text-slate-500">
            <span>Objective 2</span>
            <span className="mx-2 text-slate-300">·</span>
            <span>Automated Presence-Duration Tracking</span>
            <span className="mx-2 text-slate-300">·</span>
            <span>Zero Biometric Storage</span>
          </div>
          <h1 className="mt-1 text-2xl font-semibold tracking-tight text-slate-900">
            02. Automated Attendance Tracker
          </h1>
        </div>
        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => setPrivacyBlur((v) => !v)}
            className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium whitespace-nowrap shrink-0 cursor-pointer ${
              privacyBlur
                ? "border-blue-300 bg-blue-50 text-blue-800"
                : "border-slate-300 bg-white text-slate-700 hover:bg-slate-50"
            }`}
          >
            {privacyBlur ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
            {privacyBlur ? "Privacy blur on" : "Privacy blur off"}
          </button>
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
                <CameraOff className="h-3.5 w-3.5" />
                Switch to simulation
              </>
            ) : (
              <>
                <Camera className="h-3.5 w-3.5" />
                Enable live camera
              </>
            )}
          </button>
          <button
            type="button"
            onClick={onExportCsv}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Download className="h-3.5 w-3.5" />
            Export CSV
          </button>
        </div>
      </div>

      {liveMetrics.error && (
        <div className="rounded-lg border border-amber-200 bg-amber-50 px-4 py-2.5 text-xs text-amber-900">
          {liveMetrics.error}
        </div>
      )}

      {/* Viewport + Controls Split */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <section className="rounded-xl border border-slate-200 bg-white p-4 lg:col-span-8">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2 text-xs">
            <div className="text-slate-600">
              {sensorMode === "live" ? (
                <span>
                  Live browser stream · Detector: <strong className="text-slate-900">{liveMetrics.detectorType}</strong> ·{" "}
                  <span className="font-mono tabular-nums">{liveMetrics.detectedRegions.length} active regions</span>
                </span>
              ) : (
                <span>
                  Click any anonymous bounding box to simulate a student stepping out or returning to frame.
                </span>
              )}
            </div>
            <button
              type="button"
              onClick={() => setShowBoxes((v) => !v)}
              className="text-xs font-medium text-blue-700 hover:text-blue-800 whitespace-nowrap shrink-0 cursor-pointer"
            >
              {showBoxes ? "Hide tracker boxes" : "Show tracker boxes"}
            </button>
          </div>

          <div className="relative aspect-video w-full overflow-hidden rounded-lg bg-slate-900">
            {/* Live Camera Feed (kept mounted with videoRef) */}
            <video
              ref={videoRef}
              muted
              playsInline
              className={`h-full w-full object-cover ${sensorMode === "live" ? "block" : "hidden"} ${
                privacyBlur ? "blur-md scale-105" : ""
              }`}
            />

            {/* Simulation Classroom Backdrop */}
            {sensorMode === "simulation" &&
              (imgFailed ? (
                <div className="flex h-full w-full items-center justify-center bg-gradient-to-br from-slate-800 to-slate-900 text-slate-300">
                  <span className="text-sm">Classroom simulation coordinate stage</span>
                </div>
              ) : (
                <img
                  src={CLASSROOM_SIM_IMAGE}
                  alt="Simulated modern seminar classroom viewed from the instructor podium"
                  referrerPolicy="no-referrer"
                  onError={() => setImgFailed(true)}
                  className="h-full w-full object-cover select-none"
                />
              ))}

            {/* Subtle dark scrim for crisp overlays */}
            <div className="pointer-events-none absolute inset-0 bg-slate-950/15" />

            {/* Simulation Face Privacy Masks & Anonymous Bounding Boxes */}
            {sensorMode === "simulation" &&
              participants.map((p) => {
                const status = computeAttendanceStatus(p.dwellSec, elapsedSec, thresholdPct);
                const borderColor = !p.isDetectedNow
                  ? "border-slate-400/70 border-dashed"
                  : status === "present"
                  ? "border-emerald-400"
                  : status === "partial"
                  ? "border-amber-400"
                  : "border-rose-400";
                const tagBg = !p.isDetectedNow
                  ? "bg-slate-800/85 text-slate-200"
                  : status === "present"
                  ? "bg-emerald-700/90 text-white"
                  : status === "partial"
                  ? "bg-amber-700/90 text-white"
                  : "bg-rose-700/90 text-white";

                return (
                  <div key={p.id}>
                    {/* Targeted face blur region (protects biometric identity while keeping classroom legible) */}
                    {privacyBlur && p.isDetectedNow && (
                      <div
                        className="pointer-events-none absolute rounded-full border border-white/25 bg-slate-900/20"
                        style={{
                          left: `${p.face.cx - p.face.rw / 2}%`,
                          top: `${p.face.cy - p.face.rh / 2}%`,
                          width: `${p.face.rw}%`,
                          height: `${p.face.rh}%`,
                          backdropFilter: "blur(12px)",
                          WebkitBackdropFilter: "blur(12px)",
                        }}
                      />
                    )}
                    {showBoxes && (
                      <button
                        type="button"
                        onClick={() => onToggleParticipant(p.id)}
                        title={`Toggle ${p.anonymousCode} frame presence`}
                        className={`absolute rounded border-[1.5px] transition-opacity duration-150 cursor-pointer ${borderColor} ${
                          p.isDetectedNow ? "bg-emerald-400/5 hover:bg-emerald-400/15" : "bg-slate-900/35 hover:bg-slate-900/20"
                        }`}
                        style={{
                          left: `${p.box.x}%`,
                          top: `${p.box.y}%`,
                          width: `${p.box.w}%`,
                          height: `${p.box.h}%`,
                        }}
                      >
                        <span
                          className={`absolute -top-4 left-0 rounded px-1 py-px font-mono text-[9px] font-medium leading-tight whitespace-nowrap tabular-nums ${tagBg}`}
                        >
                          {p.anonymousCode} {p.isDetectedNow ? "" : "· away"}
                        </span>
                      </button>
                    )}
                  </div>
                );
              })}

            {/* Live Mode Detected Regions Overlay */}
            {sensorMode === "live" &&
              showBoxes &&
              liveMetrics.detectedRegions.map((reg, idx) => (
                <div
                  key={idx}
                  className="pointer-events-none absolute rounded border border-emerald-400 bg-emerald-400/10"
                  style={{
                    left: `${reg.x}%`,
                    top: `${reg.y}%`,
                    width: `${reg.w}%`,
                    height: `${reg.h}%`,
                  }}
                >
                  <span className="absolute -top-4 left-0 rounded bg-emerald-700/90 px-1 py-px font-mono text-[9px] text-white whitespace-nowrap tabular-nums">
                    R-{String(idx + 1).padStart(2, "0")} · {reg.score}%
                  </span>
                </div>
              ))}
          </div>
        </section>

        {/* Presence Threshold Rules Panel */}
        <section className="flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-5 lg:col-span-4">
          <div className="space-y-5">
            <div>
              <h2 className="text-base font-semibold text-slate-900">Presence-Duration Rules</h2>
              <p className="mt-1 text-xs text-slate-500">
                Attendance uses cumulative dwell time rather than a single snapshot frame, preventing false absences from brief movement.
              </p>
            </div>

            <label className="block">
              <div className="mb-1.5 flex items-center justify-between text-xs">
                <span className="font-medium text-slate-800">Present threshold</span>
                <span className="font-mono font-semibold text-blue-700 tabular-nums">
                  {thresholdPct}% of session
                </span>
              </div>
              <input
                type="range"
                min={30}
                max={95}
                step={5}
                value={thresholdPct}
                onChange={(e) => onChangeThreshold(Number(e.target.value))}
                className="cp-slider w-full"
              />
              <div className="mt-1.5 flex justify-between font-mono text-[10px] text-slate-400 tabular-nums">
                <span>30%</span>
                <span>Partial: ≥{Math.max(20, Math.round(thresholdPct * 0.45))}%</span>
                <span>95%</span>
              </div>
            </label>

            <div className="divide-y divide-slate-100 border-y border-slate-100">
              <div className="flex items-center justify-between py-2.5 text-sm">
                <span className="inline-flex items-center gap-2 text-slate-700">
                  <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                  Present
                </span>
                <span className="font-mono font-semibold text-slate-900 tabular-nums">
                  {counts.present}
                </span>
              </div>
              <div className="flex items-center justify-between py-2.5 text-sm">
                <span className="inline-flex items-center gap-2 text-slate-700">
                  <Clock className="h-4 w-4 text-amber-600" />
                  Partial / Late
                </span>
                <span className="font-mono font-semibold text-slate-900 tabular-nums">
                  {counts.partial}
                </span>
              </div>
              <div className="flex items-center justify-between py-2.5 text-sm">
                <span className="inline-flex items-center gap-2 text-slate-700">
                  <UserX className="h-4 w-4 text-rose-600" />
                  Absent
                </span>
                <span className="font-mono font-semibold text-slate-900 tabular-nums">
                  {counts.absent}
                </span>
              </div>
            </div>
          </div>

          <div className="mt-4 rounded-lg bg-slate-50 p-3 text-xs text-slate-600 leading-relaxed">
            Session clock: <span className="font-mono font-medium text-slate-900 tabular-nums">{formatDuration(elapsedSec)}</span>. Optional seat labels typed in the roster stay exclusively in browser storage and are never sent to AI endpoints.
          </div>
        </section>
      </div>

      {/* Attendance Roster Table */}
      <section className="rounded-xl border border-slate-200 bg-white">
        <div className="flex flex-col gap-3 border-b border-slate-200 p-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-1 rounded-lg bg-slate-100 p-1 w-fit">
            {(
              [
                { id: "all", label: `All (${enriched.length})` },
                { id: "present", label: `Present (${counts.present})` },
                { id: "partial", label: `Partial (${counts.partial})` },
                { id: "absent", label: `Absent (${counts.absent})` },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setStatusFilter(tab.id)}
                className={`rounded-md px-2.5 py-1 text-xs font-medium whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                  statusFilter === tab.id
                    ? "bg-white text-slate-900 shadow-xs"
                    : "text-slate-600 hover:text-slate-900"
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <div className="relative w-full sm:w-64">
            <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Filter by ID, row, or seat label"
              className="w-full rounded-lg border border-slate-200 bg-white py-1.5 pl-8 pr-3 text-xs text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none"
            />
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-slate-200 bg-slate-50/70 text-slate-500">
              <tr>
                <th className="px-4 py-2.5 font-medium">Anonymous ID</th>
                <th className="px-4 py-2.5 font-medium">Local Seat Label (Optional)</th>
                <th className="px-4 py-2.5 font-medium">Zone</th>
                <th className="px-4 py-2.5 font-medium text-right">First Seen</th>
                <th className="px-4 py-2.5 font-medium text-right">Last Seen</th>
                <th className="px-4 py-2.5 font-medium text-right">Dwell Time</th>
                <th className="px-4 py-2.5 font-medium text-right">Presence</th>
                <th className="px-4 py-2.5 font-medium">Status</th>
                <th className="px-4 py-2.5 font-medium text-right">Frame</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={9} className="px-4 py-8 text-center text-slate-500">
                    No tracked participants match your current filter.
                  </td>
                </tr>
              ) : (
                filtered.map((p) => (
                  <tr key={p.id} className="hover:bg-slate-50/70 transition-colors">
                    <td className="px-4 py-2.5 font-mono font-semibold text-slate-900 tabular-nums">
                      {p.anonymousCode}
                    </td>
                    <td className="px-4 py-2">
                      <input
                        type="text"
                        value={p.localLabel}
                        onChange={(e) => onUpdateSeatLabel(p.anonymousCode, e.target.value)}
                        placeholder="Add local alias..."
                        className="w-36 rounded border border-transparent bg-transparent px-1.5 py-0.5 text-xs text-slate-800 placeholder:text-slate-400 hover:border-slate-200 focus:border-blue-500 focus:bg-white focus:outline-none"
                      />
                    </td>
                    <td className="px-4 py-2.5 text-slate-600">{p.row}</td>
                    <td className="px-4 py-2.5 text-right font-mono text-slate-600 tabular-nums">
                      {p.firstSeenSec !== null ? formatDuration(p.firstSeenSec) : "--:--"}
                    </td>
                    <td className="px-4 py-2.5 text-right font-mono text-slate-600 tabular-nums">
                      {p.lastSeenSec !== null ? formatDuration(p.lastSeenSec) : "--:--"}
                    </td>
                    <td className="px-4 py-2.5 text-right font-mono text-slate-800 tabular-nums">
                      {formatDuration(p.dwellSec)}
                    </td>
                    <td className="px-4 py-2.5 text-right font-mono font-medium text-slate-900 tabular-nums">
                      {p.pct}%
                    </td>
                    <td className="px-4 py-2.5">
                      {p.status === "present" ? (
                        <span className="inline-flex items-center gap-1 font-medium text-emerald-700">
                          <CheckCircle2 className="h-3.5 w-3.5" />
                          Present
                        </span>
                      ) : p.status === "partial" ? (
                        <span className="inline-flex items-center gap-1 font-medium text-amber-700">
                          <Clock className="h-3.5 w-3.5" />
                          Partial
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 font-medium text-rose-700">
                          <UserX className="h-3.5 w-3.5" />
                          Absent
                        </span>
                      )}
                    </td>
                    <td className="px-4 py-2.5 text-right">
                      <button
                        type="button"
                        onClick={() => onToggleParticipant(p.id)}
                        className="text-xs font-medium text-blue-700 hover:text-blue-800 whitespace-nowrap shrink-0 cursor-pointer"
                      >
                        {p.isDetectedNow ? "Mark away" : "Mark in frame"}
                      </button>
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
