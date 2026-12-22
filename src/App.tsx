import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Activity,
  Archive,
  BarChart3,
  LayoutDashboard,
  Menu,
  Pause,
  Play,
  RotateCcw,
  ShieldCheck,
  Sparkles,
  UserCheck,
  X,
} from "lucide-react";
import type {
  AnonymizedTelemetryPayload,
  AudioSnapshot,
  ClassroomEventInjection,
  FusionWeights,
  InsightEvaluation,
  InsightRecord,
  NavView,
  ParticipantBox,
  ScenarioId,
  SensorMode,
  StoredSession,
  TimelinePoint,
} from "./types/classroom";
import {
  buildAttendanceCsv,
  clamp,
  computeAttendanceStatus,
  createInitialAudioSnapshot,
  createInitialParticipants,
  createInitialTimeline,
  downloadTextFile,
  formatDuration,
  INSTRUCTOR_AVATAR,
  SCENARIO_PRESETS,
} from "./lib/classroomData";
import {
  clearAllLocalData,
  loadSeatLabels,
  loadStoredInsights,
  loadStoredSessions,
  loadSystemPrompt,
  saveSeatLabels,
  saveStoredInsights,
  saveStoredSessions,
  saveSystemPrompt,
} from "./lib/storage";
import { useLocalSensors } from "./hooks/useLocalSensors";
import { OverviewView } from "./components/OverviewView";
import { MultimodalLabView } from "./components/MultimodalLabView";
import { AttendanceView } from "./components/AttendanceView";
import { EngagementView } from "./components/EngagementView";
import { InsightsView } from "./components/InsightsView";
import { SessionsView } from "./components/SessionsView";

const NAV_ITEMS: Array<{
  id: NavView;
  label: string;
  section?: string;
  icon: typeof LayoutDashboard;
}> = [
  { id: "overview", label: "Overview", icon: LayoutDashboard },
  { id: "multimodal", label: "01. Multimodal Lab", section: "Curriculum", icon: Activity },
  { id: "attendance", label: "02. Attendance", icon: UserCheck },
  { id: "engagement", label: "03. Engagement & Audio", icon: BarChart3 },
  { id: "insights", label: "04. Insights & Ethics", icon: Sparkles },
  { id: "sessions", label: "05. Sessions & Export", icon: Archive },
];

const VIEW_BREADCRUMBS: Record<NavView, string> = {
  overview: "Overview",
  multimodal: "01. Multimodal Lab",
  attendance: "02. Attendance Tracker",
  engagement: "03. Engagement & Audio",
  insights: "04. Insights & Governance",
  sessions: "05. Sessions & Export",
};

const DEFAULT_WEIGHTS: FusionWeights = {
  visual: 0.45,
  audio: 0.35,
  interaction: 0.2,
};

export default function App() {
  const [activeView, setActiveView] = useState<NavView>("overview");
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const [scenarioId, setScenarioId] = useState<ScenarioId>("lecture");
  const scenario = useMemo(
    () => SCENARIO_PRESETS.find((s) => s.id === scenarioId) || SCENARIO_PRESETS[0],
    [scenarioId]
  );

  const [sensorMode, setSensorMode] = useState<SensorMode>("simulation");
  const [isRunning, setIsRunning] = useState(true);
  const [elapsedSec, setElapsedSec] = useState(900); // Start at 15:00 with populated analytics
  const [thresholdPct, setThresholdPct] = useState(65);
  const [weights, setWeights] = useState<FusionWeights>(DEFAULT_WEIGHTS);

  const [participants, setParticipants] = useState<ParticipantBox[]>(() =>
    createInitialParticipants(900)
  );
  const [timeline, setTimeline] = useState<TimelinePoint[]>(() =>
    createInitialTimeline(SCENARIO_PRESETS[0])
  );
  const [audio, setAudio] = useState<AudioSnapshot>(() =>
    createInitialAudioSnapshot(SCENARIO_PRESETS[0])
  );
  const [lastEventLabel, setLastEventLabel] = useState<string | null>(null);
  const [toastMsg, setToastMsg] = useState<string | null>(null);
  const [avatarFailed, setAvatarFailed] = useState(false);

  // Offline persisted state
  const [sessions, setSessions] = useState<StoredSession[]>(() => loadStoredSessions());
  const [insights, setInsights] = useState<InsightRecord[]>(() => loadStoredInsights());
  const [seatLabels, setSeatLabels] = useState<Record<string, string>>(() => loadSeatLabels());
  const [systemPrompt, setSystemPrompt] = useState<string>(() => loadSystemPrompt());

  const { attachVideoElement, metrics: liveMetrics, startSensors, stopSensors } = useLocalSensors();
  const localVideoRef = useRef<HTMLVideoElement | null>(null);

  const showToast = useCallback((msg: string) => {
    setToastMsg(msg);
    window.setTimeout(() => {
      setToastMsg((cur) => (cur === msg ? null : cur));
    }, 2800);
  }, []);

  // Rebind video ref whenever user navigates back to Attendance
  useEffect(() => {
    attachVideoElement(localVideoRef.current);
  }, [activeView, sensorMode, attachVideoElement]);

  // Compute weighted composite engagement score helper
  const computeComposite = useCallback(
    (v: number, a: number, i: number, w: FusionWeights) => {
      const total = w.visual + w.audio + w.interaction || 1;
      return Math.round(clamp((v * w.visual + a * w.audio + i * w.interaction) / total, 0, 100));
    },
    []
  );

  // Synchronize entire timeline whenever user adjusts fusion weights
  const reweightedTimeline = useMemo(
    () =>
      timeline.map((pt) => ({
        ...pt,
        engagement: computeComposite(pt.visual, pt.audio, pt.interaction, weights),
      })),
    [timeline, weights, computeComposite]
  );

  // Current real-time modality scores
  const latestPoint = reweightedTimeline[reweightedTimeline.length - 1] || {
    visual: scenario.baseVisual,
    audio: scenario.baseAudio,
    interaction: scenario.baseInteraction,
    engagement: computeComposite(
      scenario.baseVisual,
      scenario.baseAudio,
      scenario.baseInteraction,
      weights
    ),
  };

  const visualScore = sensorMode === "live" && liveMetrics.active ? liveMetrics.visualStability : latestPoint.visual;
  const audioScore =
    sensorMode === "live" && liveMetrics.active
      ? Math.round(clamp(20 + liveMetrics.rmsLevel * 82, 20, 96))
      : latestPoint.audio;
  const interactionScore = latestPoint.interaction;
  const compositeScore = computeComposite(visualScore, audioScore, interactionScore, weights);

  // Effective audio snapshot (blends live mic analyser when active)
  const effectiveAudio = useMemo<AudioSnapshot>(() => {
    if (sensorMode === "live" && liveMetrics.active && liveMetrics.micAvailable) {
      return {
        ...audio,
        avgEnergyDb: liveMetrics.energyDb,
        rmsLevel: liveMetrics.rmsLevel,
        spectrum: liveMetrics.spectrum,
        dominantBand: liveMetrics.dominantBand,
      };
    }
    return audio;
  }, [sensorMode, liveMetrics, audio]);

  // Simulation tick loop (1 Hz)
  useEffect(() => {
    if (!isRunning) return;

    const timer = window.setInterval(() => {
      setElapsedSec((prev) => {
        const nextSec = prev + 1;

        // Update participant dwell times for those currently detected
        setParticipants((prevList) =>
          prevList.map((p) => {
            if (!p.isDetectedNow) return p;
            return {
              ...p,
              dwellSec: p.dwellSec + 1,
              firstSeenSec: p.firstSeenSec ?? nextSec,
              lastSeenSec: nextSec,
              postureVariance: clamp(
                p.postureVariance + (Math.random() > 0.5 ? 1 : -1),
                10,
                65
              ),
            };
          })
        );

        // Animate FFT spectrum smoothly in simulation mode
        if (sensorMode === "simulation") {
          setAudio((prevAudio) => {
            const energyFactor = clamp((prevAudio.avgEnergyDb + 42) / 28, 0.25, 0.95);
            const nextSpectrum = prevAudio.spectrum.map((bin, idx) => {
              const target =
                (Math.exp(-Math.pow((idx - 8) / 5.5, 2)) +
                  Math.exp(-Math.pow((idx - 15) / 3.8, 2)) * 0.42) *
                energyFactor;
              const jitter = (Math.random() - 0.5) * 0.16;
              return clamp(bin * 0.45 + target * 0.55 + jitter, 0.05, 0.98);
            });
            return {
              ...prevAudio,
              spectrum: nextSpectrum,
              rmsLevel: Number(clamp(energyFactor * 0.62 + (Math.random() - 0.5) * 0.04, 0.12, 0.9).toFixed(2)),
            };
          });
        }

        // Append a timeline point every 30 simulated seconds for living chart movement
        if (nextSec % 30 === 0) {
          setTimeline((prevTl) => {
            const last = prevTl[prevTl.length - 1];
            const minute = Math.round((nextSec / 60) * 10) / 10;
            const mm = String(Math.floor(nextSec / 60)).padStart(2, "0");
            const ss = String(nextSec % 60).padStart(2, "0");
            const nextV = clamp(Math.round(last.visual + (Math.random() - 0.48) * 4), 35, 97);
            const nextA = clamp(Math.round(last.audio + (Math.random() - 0.48) * 5), 30, 96);
            const nextI = clamp(Math.round(last.interaction + (Math.random() - 0.5) * 5), 25, 97);
            const nextPt: TimelinePoint = {
              minute,
              label: `${mm}:${ss}`,
              visual: nextV,
              audio: nextA,
              interaction: nextI,
              engagement: computeComposite(nextV, nextA, nextI, weights),
              activeRatio: last.activeRatio,
              energyDb: Math.round(-36 + (nextA / 100) * 18),
            };
            return [...prevTl.slice(-29), nextPt];
          });
        }

        return nextSec;
      });
    }, 1000);

    return () => window.clearInterval(timer);
  }, [isRunning, sensorMode, weights, computeComposite]);

  const handleSelectScenario = (id: ScenarioId) => {
    const preset = SCENARIO_PRESETS.find((s) => s.id === id);
    if (!preset) return;
    setScenarioId(id);
    setElapsedSec(900);
    setParticipants(createInitialParticipants(900));
    setTimeline(createInitialTimeline(preset));
    setAudio(createInitialAudioSnapshot(preset));
    setLastEventLabel(null);
    showToast(`Loaded scenario: ${preset.label}`);
  };

  const handleResetSession = () => {
    setElapsedSec(900);
    setParticipants(createInitialParticipants(900));
    setTimeline(createInitialTimeline(scenario));
    setAudio(createInitialAudioSnapshot(scenario));
    setLastEventLabel(null);
    showToast("Session telemetry reset to baseline.");
  };

  const handleStartLive = async () => {
    const ok = await startSensors();
    if (ok) {
      setSensorMode("live");
      setIsRunning(true);
      showToast("Live local sensors active. Raw video and audio stay in memory.");
    }
  };

  const handleStopLive = () => {
    stopSensors();
    setSensorMode("simulation");
    showToast("Switched back to Classroom Simulation Mode.");
  };

  const handleToggleParticipant = (id: string) => {
    setParticipants((prev) =>
      prev.map((p) => {
        if (p.id !== id) return p;
        const nextDetected = !p.isDetectedNow;
        return {
          ...p,
          isDetectedNow: nextDetected,
          firstSeenSec: p.firstSeenSec ?? elapsedSec,
          lastSeenSec: nextDetected ? elapsedSec : p.lastSeenSec,
          lastEvent: nextDetected ? "Returned to frame" : "Stepped out of frame",
        };
      })
    );
  };

  const handleInjectEvent = (ev: ClassroomEventInjection) => {
    setLastEventLabel(ev.label);
    const mm = String(Math.floor(elapsedSec / 60)).padStart(2, "0");
    const ss = String(elapsedSec % 60).padStart(2, "0");

    setTimeline((prev) => {
      const last = prev[prev.length - 1];
      const nextV = clamp(last.visual + ev.visualDelta, 28, 98);
      const nextA = clamp(last.audio + ev.audioDelta, 22, 98);
      const nextI = clamp(last.interaction + ev.interactionDelta, 18, 98);
      const nextPoint: TimelinePoint = {
        minute: Math.round((elapsedSec / 60) * 10) / 10,
        label: `${mm}:${ss}`,
        visual: nextV,
        audio: nextA,
        interaction: nextI,
        engagement: computeComposite(nextV, nextA, nextI, weights),
        activeRatio: last.activeRatio,
        energyDb: clamp(Math.round(-36 + (nextA / 100) * 20), -58, -6),
        event: ev.label,
      };
      return [...prev.slice(-29), nextPoint];
    });

    setAudio((prev) => {
      const student = clamp(prev.studentTalkPct + ev.studentTalkBoost, 4, 80);
      const cross = clamp(prev.crossTalkPct + ev.crossTalkBoost, 1, 45);
      const silence = clamp(prev.silencePct + ev.silenceBoost, 4, 70);
      const teacher = clamp(100 - student - cross - silence, 10, 82);
      const norm = student + cross + silence + teacher;

      const sPct = Math.round((student / norm) * 100);
      const cPct = Math.round((cross / norm) * 100);
      const silPct = Math.round((silence / norm) * 100);
      const tPct = Math.max(0, 100 - sPct - cPct - silPct);

      return {
        ...prev,
        teacherTalkPct: tPct,
        studentTalkPct: sPct,
        silencePct: silPct,
        crossTalkPct: cPct,
        avgEnergyDb: clamp(prev.avgEnergyDb + Math.round(ev.audioDelta * 0.35), -52, -8),
        questionTurns: prev.questionTurns + (ev.id === "qa-burst" ? 3 : 0),
        dominantBand:
          cPct >= 14 ? "Cross-talk" : sPct >= 32 ? "Discussion" : silPct >= 32 ? "Silence" : "Speech",
      };
    });

    showToast(`Injected event: ${ev.label}`);
  };

  const handleUpdateSeatLabel = (anonymousCode: string, label: string) => {
    setSeatLabels((prev) => {
      const next = { ...prev, [anonymousCode]: label };
      saveSeatLabels(next);
      return next;
    });
  };

  const handleSaveInsight = (record: InsightRecord) => {
    setInsights((prev) => {
      const next = [record, ...prev];
      saveStoredInsights(next);
      return next;
    });
    showToast("Teaching brief generated and saved locally.");
  };

  const handleSaveEvaluation = (evaluation: InsightEvaluation) => {
    setInsights((prev) => {
      const next = prev.map((rec) =>
        rec.id === evaluation.insightId ? { ...rec, evaluation } : rec
      );
      saveStoredInsights(next);
      return next;
    });
  };

  const handleChangeSystemPrompt = (val: string) => {
    setSystemPrompt(val);
    saveSystemPrompt(val);
  };

  const handleExportCsv = () => {
    const csv = buildAttendanceCsv(participants, elapsedSec, thresholdPct, seatLabels);
    downloadTextFile(
      `classpulse_${scenario.courseCode.toLowerCase()}_attendance.csv`,
      csv,
      "text/csv"
    );
    showToast("Attendance CSV downloaded.");
  };

  const handleSaveCurrentSession = (customTitle: string) => {
    const avgEng = Math.round(
      reweightedTimeline.reduce((s, p) => s + p.engagement, 0) / Math.max(1, reweightedTimeline.length)
    );
    const avgVis = Math.round(
      reweightedTimeline.reduce((s, p) => s + p.visual, 0) / Math.max(1, reweightedTimeline.length)
    );
    const avgAud = Math.round(
      reweightedTimeline.reduce((s, p) => s + p.audio, 0) / Math.max(1, reweightedTimeline.length)
    );
    const avgInt = Math.round(
      reweightedTimeline.reduce((s, p) => s + p.interaction, 0) / Math.max(1, reweightedTimeline.length)
    );

    const presentCount = participants.filter(
      (p) => computeAttendanceStatus(p.dwellSec, elapsedSec, thresholdPct) === "present"
    ).length;
    const partialCount = participants.filter(
      (p) => computeAttendanceStatus(p.dwellSec, elapsedSec, thresholdPct) === "partial"
    ).length;
    const absentCount = participants.length - presentCount - partialCount;

    const record: StoredSession = {
      id: `sess-${Date.now()}`,
      title: customTitle || `${scenario.title} (${new Date().toLocaleTimeString()})`,
      courseCode: scenario.courseCode,
      scenario: scenarioId,
      savedAt: new Date().toISOString(),
      durationSec: elapsedSec,
      sensorMode,
      thresholdPct,
      weights,
      summary: {
        avgEngagement: avgEng,
        avgVisual: avgVis,
        avgAudio: avgAud,
        avgInteraction: avgInt,
        presentCount,
        partialCount,
        absentCount,
        totalTracked: participants.length,
      },
      audioProfile: effectiveAudio,
      timeline: reweightedTimeline,
      attendanceSnapshot: participants.map((p) => {
        const presencePct = elapsedSec > 0 ? Math.min(100, Math.round((p.dwellSec / elapsedSec) * 100)) : 0;
        return {
          anonymousCode: p.anonymousCode,
          row: p.row,
          dwellSec: p.dwellSec,
          presencePct,
          status: computeAttendanceStatus(p.dwellSec, elapsedSec, thresholdPct),
        };
      }),
    };

    setSessions((prev) => {
      const next = [record, ...prev];
      saveStoredSessions(next);
      return next;
    });
    showToast("Session snapshot saved to offline storage.");
  };

  const handleDeleteSession = (id: string) => {
    setSessions((prev) => {
      const next = prev.filter((s) => s.id !== id);
      saveStoredSessions(next);
      return next;
    });
  };

  const handleClearAllData = () => {
    clearAllLocalData();
    setSessions([]);
    setInsights([]);
    setSeatLabels({});
    showToast("All offline records cleared.");
  };

  // Build strictly anonymized telemetry payload for Gemini Insights Studio
  const anonymizedPayload = useMemo<AnonymizedTelemetryPayload>(() => {
    const presentCount = participants.filter(
      (p) => computeAttendanceStatus(p.dwellSec, elapsedSec, thresholdPct) === "present"
    ).length;
    const partialCount = participants.filter(
      (p) => computeAttendanceStatus(p.dwellSec, elapsedSec, thresholdPct) === "partial"
    ).length;
    const absentCount = participants.length - presentCount - partialCount;

    const avgEng = Math.round(
      reweightedTimeline.reduce((s, p) => s + p.engagement, 0) / Math.max(1, reweightedTimeline.length)
    );
    const avgVis = Math.round(
      reweightedTimeline.reduce((s, p) => s + p.visual, 0) / Math.max(1, reweightedTimeline.length)
    );
    const avgAud = Math.round(
      reweightedTimeline.reduce((s, p) => s + p.audio, 0) / Math.max(1, reweightedTimeline.length)
    );
    const avgInt = Math.round(
      reweightedTimeline.reduce((s, p) => s + p.interaction, 0) / Math.max(1, reweightedTimeline.length)
    );

    const norm = weights.visual + weights.audio + weights.interaction || 1;

    return {
      sessionTitle: `${scenario.courseCode}: ${scenario.title}`,
      scenario: scenario.label,
      durationMinutes: Number((elapsedSec / 60).toFixed(1)),
      totalTracked: participants.length,
      presentCount,
      partialCount,
      absentCount,
      attendanceThresholdPct: thresholdPct,
      avgEngagement: avgEng,
      avgVisualScore: avgVis,
      avgAudioScore: avgAud,
      avgInteractionScore: avgInt,
      weights: {
        visual: Number((weights.visual / norm).toFixed(2)),
        audio: Number((weights.audio / norm).toFixed(2)),
        interaction: Number((weights.interaction / norm).toFixed(2)),
      },
      audioProfile: {
        teacherTalkPct: effectiveAudio.teacherTalkPct,
        studentTalkPct: effectiveAudio.studentTalkPct,
        silencePct: effectiveAudio.silencePct,
        crossTalkPct: effectiveAudio.crossTalkPct,
        avgEnergyDb: effectiveAudio.avgEnergyDb,
        questionTurns: effectiveAudio.questionTurns,
      },
      timeline: reweightedTimeline.map((pt) => {
        const entry: AnonymizedTelemetryPayload["timeline"][number] = {
          minute: pt.minute,
          engagement: pt.engagement,
          visual: pt.visual,
          audio: pt.audio,
          interaction: pt.interaction,
          activeRatio: pt.activeRatio,
        };
        if (pt.event) entry.event = pt.event;
        return entry;
      }),
      privacyGuarantees: {
        rawVideoTransmitted: false,
        rawAudioTransmitted: false,
        studentIdentifiersTransmitted: false,
      },
    };
  }, [participants, elapsedSec, thresholdPct, reweightedTimeline, weights, scenario, effectiveAudio]);

  const activeDetected = participants.filter((p) => p.isDetectedNow).length;

  const navigateTo = (view: NavView) => {
    setActiveView(view);
    setMobileMenuOpen(false);
  };

  const renderSidebarContent = () => (
    <div className="flex h-full flex-col justify-between">
      <div>
        {/* Brand Wordmark */}
        <div className="flex h-16 items-center justify-between border-b border-slate-200 px-5">
          <button
            type="button"
            onClick={() => navigateTo("overview")}
            className="font-display text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0 cursor-pointer"
          >
            ClassPulse AI
          </button>
          <button
            type="button"
            onClick={() => setMobileMenuOpen(false)}
            className="lg:hidden rounded-md p-1 text-slate-500 hover:bg-slate-100"
            aria-label="Close navigation menu"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Navigation Links */}
        <nav className="space-y-0.5 p-3">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const isActive = activeView === item.id;
            return (
              <div key={item.id}>
                {item.section && (
                  <div className="px-3 pt-4 pb-1.5 text-[11px] font-medium text-slate-400">
                    {item.section}
                  </div>
                )}
                <button
                  type="button"
                  onClick={() => navigateTo(item.id)}
                  className={`flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-xs font-medium whitespace-nowrap transition-colors cursor-pointer ${
                    isActive
                      ? "bg-blue-50 text-blue-800"
                      : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"
                  }`}
                >
                  <Icon className={`h-4 w-4 shrink-0 ${isActive ? "text-blue-700" : "text-slate-400"}`} />
                  <span className="truncate">{item.label}</span>
                </button>
              </div>
            );
          })}
        </nav>
      </div>

      {/* Instructor Footer Strip */}
      <div className="border-t border-slate-200 p-4 space-y-3">
        <div className="flex items-start gap-2 rounded-lg bg-slate-50 p-2.5 text-[11px] text-slate-600 leading-snug">
          <ShieldCheck className="h-4 w-4 shrink-0 text-emerald-600 mt-0.5" />
          <span>On-device privacy mode. Raw camera & mic never leave your browser.</span>
        </div>
        <div className="flex items-center gap-2.5">
          {avatarFailed ? (
            <div className="flex h-8 w-8 items-center justify-center rounded-full bg-slate-200 text-xs font-semibold text-slate-700 shrink-0">
              DR
            </div>
          ) : (
            <img
              src={INSTRUCTOR_AVATAR}
              alt="Instructor profile portrait"
              referrerPolicy="no-referrer"
              onError={() => setAvatarFailed(true)}
              className="h-8 w-8 rounded-full object-cover shrink-0 border border-slate-200"
            />
          )}
          <div className="min-w-0">
            <div className="truncate text-xs font-medium text-slate-900">Dr. Elena Vance</div>
            <div className="truncate text-[11px] text-slate-500">Course Instructor</div>
          </div>
        </div>
      </div>
    </div>
  );

  return (
    <div className="flex min-h-screen bg-[#F6F7F9] text-slate-900">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:fixed lg:inset-y-0 lg:flex lg:w-[248px] lg:flex-col lg:border-r lg:border-slate-200 lg:bg-white">
        {renderSidebarContent()}
      </aside>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-slate-900/40"
            onClick={() => setMobileMenuOpen(false)}
          />
          <aside className="relative z-10 w-[260px] max-w-[85vw] bg-white shadow-xl">
            {renderSidebarContent()}
          </aside>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex flex-1 flex-col lg:pl-[248px] min-w-0">
        {/* Top Bar Contract: Breadcrumb | Single-line Session Control */}
        <header className="sticky top-0 z-20 flex h-16 items-center justify-between gap-4 border-b border-slate-200 bg-white/95 px-4 backdrop-blur sm:px-6">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              className="lg:hidden rounded-md p-1.5 text-slate-600 hover:bg-slate-100"
              aria-label="Open navigation menu"
            >
              <Menu className="h-5 w-5" />
            </button>
            <div className="flex items-center gap-2 text-xs text-slate-500 min-w-0 truncate">
              <span className="hidden sm:inline whitespace-nowrap shrink-0">ClassPulse AI</span>
              <span className="hidden sm:inline text-slate-300">/</span>
              <span className="font-medium text-slate-900 truncate">
                {VIEW_BREADCRUMBS[activeView]}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            <span className="hidden sm:inline font-mono text-xs text-slate-600 tabular-nums whitespace-nowrap shrink-0">
              {formatDuration(elapsedSec)}
            </span>
            <button
              type="button"
              onClick={handleResetSession}
              title="Reset session baseline"
              className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-50 cursor-pointer shrink-0"
            >
              <RotateCcw className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={() => setIsRunning((v) => !v)}
              className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-medium text-white hover:bg-slate-800 whitespace-nowrap shrink-0 cursor-pointer"
            >
              {isRunning ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
              {isRunning ? "Pause" : "Resume"}
            </button>
          </div>
        </header>

        {/* Active Module Viewport */}
        <main className="mx-auto w-full max-w-[1220px] flex-1 px-4 py-6 sm:px-6 lg:py-8">
          {activeView === "overview" && (
            <OverviewView
              sessionTitle={scenario.title}
              courseCode={scenario.courseCode}
              scenarioLabel={scenario.label}
              sensorMode={sensorMode}
              elapsedSec={elapsedSec}
              isRunning={isRunning}
              participants={participants}
              thresholdPct={thresholdPct}
              timeline={reweightedTimeline}
              audio={effectiveAudio}
              weights={weights}
              compositeScore={compositeScore}
              visualScore={visualScore}
              audioScore={audioScore}
              interactionScore={interactionScore}
              latestInsight={insights[0] || null}
              onNavigate={navigateTo}
              onExportCsv={handleExportCsv}
            />
          )}

          {activeView === "multimodal" && (
            <MultimodalLabView
              visualScore={visualScore}
              audioScore={audioScore}
              interactionScore={interactionScore}
              compositeScore={compositeScore}
              weights={weights}
              onChangeWeights={setWeights}
              onResetWeights={() => setWeights(DEFAULT_WEIGHTS)}
              onInjectEvent={handleInjectEvent}
              activeDetected={activeDetected}
              totalTracked={participants.length}
              audio={effectiveAudio}
              timeline={reweightedTimeline}
              lastEventLabel={lastEventLabel}
            />
          )}

          {activeView === "attendance" && (
            <AttendanceView
              sensorMode={sensorMode}
              onStartLive={handleStartLive}
              onStopLive={handleStopLive}
              videoRef={localVideoRef}
              liveMetrics={liveMetrics}
              participants={participants}
              onToggleParticipant={handleToggleParticipant}
              elapsedSec={elapsedSec}
              thresholdPct={thresholdPct}
              onChangeThreshold={setThresholdPct}
              seatLabels={seatLabels}
              onUpdateSeatLabel={handleUpdateSeatLabel}
              onExportCsv={handleExportCsv}
            />
          )}

          {activeView === "engagement" && (
            <EngagementView
              scenarioId={scenarioId}
              onSelectScenario={handleSelectScenario}
              sensorMode={sensorMode}
              onStartLive={handleStartLive}
              onStopLive={handleStopLive}
              audio={effectiveAudio}
              timeline={reweightedTimeline}
              participants={participants}
              weights={weights}
            />
          )}

          {activeView === "insights" && (
            <InsightsView
              telemetryPayload={anonymizedPayload}
              systemPrompt={systemPrompt}
              onChangeSystemPrompt={handleChangeSystemPrompt}
              insights={insights}
              onSaveInsight={handleSaveInsight}
              onSaveEvaluation={handleSaveEvaluation}
            />
          )}

          {activeView === "sessions" && (
            <SessionsView
              sessions={sessions}
              onSaveCurrentSession={handleSaveCurrentSession}
              onDeleteSession={handleDeleteSession}
              onClearAllData={handleClearAllData}
            />
          )}
        </main>
      </div>

      {/* Subtle Transient Toast Feedback */}
      {toastMsg && (
        <div
          role="status"
          className="fixed bottom-5 right-5 z-40 rounded-lg border border-slate-800 bg-slate-900 px-3.5 py-2 text-xs font-medium text-white shadow-lg"
        >
          {toastMsg}
        </div>
      )}
    </div>
  );
}
