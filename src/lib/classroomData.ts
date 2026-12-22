import type {
  AttendanceStatus,
  AudioSnapshot,
  ClassroomEventInjection,
  ParticipantBox,
  ScenarioId,
  StoredSession,
  TimelinePoint,
} from "../types/classroom";

export const CLASSROOM_SIM_IMAGE = "/src/assets/images/classroom_simulation_view_1797932354749.jpg";
export const INSTRUCTOR_AVATAR = "/src/assets/images/avatar_instructor_1797932353148.jpg";

export const DEFAULT_SYSTEM_PROMPT = `You are ClassPulse AI, an objective, privacy-preserving pedagogical analytics advisor.
You receive ONLY anonymized, aggregated classroom telemetry (no names, faces, video frames, or audio transcripts).
Analyze the session dynamics with academic rigor:
- Identify concrete attention fluctuations and correlate them with acoustic balance (teacher talk vs student talk vs silence vs cross-talk) and session events.
- Never claim knowledge of individual students or diagnose learning disabilities.
- Produce practical, immediately actionable teaching recommendations grounded directly in the observed numbers.
- Avoid hype, vague filler, or generic praise. State uncertainty explicitly when sample durations are short.`;

export interface ScenarioPreset {
  id: ScenarioId;
  label: string;
  courseCode: string;
  title: string;
  description: string;
  baseVisual: number;
  baseAudio: number;
  baseInteraction: number;
  teacherTalkPct: number;
  studentTalkPct: number;
  silencePct: number;
  crossTalkPct: number;
}

export const SCENARIO_PRESETS: ScenarioPreset[] = [
  {
    id: "lecture",
    label: "Interactive Lecture",
    courseCode: "CS-310",
    title: "Multimodal Attention & Signal Fusion",
    description: "Structured instructor delivery with scheduled Q&A check-ins every 8 minutes.",
    baseVisual: 82,
    baseAudio: 74,
    baseInteraction: 68,
    teacherTalkPct: 58,
    studentTalkPct: 22,
    silencePct: 16,
    crossTalkPct: 4,
  },
  {
    id: "discussion",
    label: "Group Discussion",
    courseCode: "ETH-204",
    title: "AI Ethics & Privacy Governance Seminar",
    description: "Peer-led breakout synthesis with frequent turn-taking and higher acoustic energy.",
    baseVisual: 78,
    baseAudio: 86,
    baseInteraction: 89,
    teacherTalkPct: 26,
    studentTalkPct: 52,
    silencePct: 9,
    crossTalkPct: 13,
  },
  {
    id: "lab",
    label: "Lab Workshop",
    courseCode: "ML-402",
    title: "On-Device Inference & Audio Pipeline Lab",
    description: "Heads-down coding intervals paired with instructor roaming check-ins.",
    baseVisual: 71,
    baseAudio: 59,
    baseInteraction: 64,
    teacherTalkPct: 32,
    studentTalkPct: 28,
    silencePct: 34,
    crossTalkPct: 6,
  },
  {
    id: "afternoon-dip",
    label: "Mid-Afternoon Dip",
    courseCode: "DS-215",
    title: "Statistical Evaluation & Rubric Design",
    description: "Extended slide lecture showing typical attention decay around minute 16-24.",
    baseVisual: 62,
    baseAudio: 51,
    baseInteraction: 42,
    teacherTalkPct: 74,
    studentTalkPct: 8,
    silencePct: 16,
    crossTalkPct: 2,
  },
];

export const EVENT_INJECTIONS: ClassroomEventInjection[] = [
  {
    id: "qa-burst",
    label: "Student Q&A Burst",
    description: "Multiple hands raised and alternating speaker turns lift acoustic engagement.",
    visualDelta: 9,
    audioDelta: 14,
    interactionDelta: 20,
    studentTalkBoost: 24,
    crossTalkBoost: 4,
    silenceBoost: -12,
  },
  {
    id: "silent-reading",
    label: "Silent Reading",
    description: "Low ambient energy with steady heads-down gaze stability.",
    visualDelta: 6,
    audioDelta: -28,
    interactionDelta: -18,
    studentTalkBoost: -18,
    crossTalkBoost: -4,
    silenceBoost: 38,
  },
  {
    id: "slide-transition",
    label: "Slide Transition",
    description: "Brief synchronized gaze refocus and slight posture shift across front rows.",
    visualDelta: 11,
    audioDelta: 4,
    interactionDelta: 3,
    studentTalkBoost: 0,
    crossTalkBoost: 0,
    silenceBoost: 4,
  },
  {
    id: "side-chatter",
    label: "Side Chatter Spike",
    description: "Elevated overlapping frequency bands with reduced forward orientation.",
    visualDelta: -16,
    audioDelta: -8,
    interactionDelta: -10,
    studentTalkBoost: 6,
    crossTalkBoost: 22,
    silenceBoost: -10,
  },
];

// Coordinates aligned precisely with the 13 visible students in classroom_simulation_view_1797932354749.jpg
export function createInitialParticipants(baseElapsedSec = 900): ParticipantBox[] {
  const layout: Array<{
    code: string;
    row: "Front" | "Middle" | "Back";
    box: { x: number; y: number; w: number; h: number };
    face: { cx: number; cy: number; rw: number; rh: number };
    presenceFactor: number;
    baseAttention: number;
    firstSeenOffset: number;
    detected: boolean;
  }> = [
    {
      code: "P-01",
      row: "Front",
      box: { x: 6.5, y: 40.5, w: 10.5, h: 33 },
      face: { cx: 11.7, cy: 46.2, rw: 4.8, rh: 9.8 },
      presenceFactor: 0.96,
      baseAttention: 86,
      firstSeenOffset: 0,
      detected: true,
    },
    {
      code: "P-02",
      row: "Front",
      box: { x: 19.6, y: 41, w: 11.8, h: 33.5 },
      face: { cx: 25.5, cy: 47.4, rw: 5.0, rh: 10.2 },
      presenceFactor: 0.94,
      baseAttention: 81,
      firstSeenOffset: 12,
      detected: true,
    },
    {
      code: "P-03",
      row: "Front",
      box: { x: 34.4, y: 42, w: 11.4, h: 31 },
      face: { cx: 40.1, cy: 48.0, rw: 5.0, rh: 10.0 },
      presenceFactor: 0.98,
      baseAttention: 89,
      firstSeenOffset: 0,
      detected: true,
    },
    {
      code: "P-04",
      row: "Front",
      box: { x: 53.0, y: 40.8, w: 12.6, h: 32 },
      face: { cx: 60.2, cy: 48.2, rw: 5.4, rh: 10.6 },
      presenceFactor: 0.91,
      baseAttention: 79,
      firstSeenOffset: 25,
      detected: true,
    },
    {
      code: "P-05",
      row: "Front",
      box: { x: 69.0, y: 42.8, w: 11.2, h: 30 },
      face: { cx: 74.6, cy: 49.4, rw: 4.8, rh: 9.8 },
      presenceFactor: 0.95,
      baseAttention: 84,
      firstSeenOffset: 5,
      detected: true,
    },
    {
      code: "P-06",
      row: "Front",
      box: { x: 84.0, y: 41.2, w: 13.4, h: 30.5 },
      face: { cx: 90.4, cy: 48.4, rw: 5.2, rh: 10.6 },
      presenceFactor: 0.87,
      baseAttention: 75,
      firstSeenOffset: 65,
      detected: true,
    },
    {
      code: "P-07",
      row: "Middle",
      box: { x: 29.0, y: 33.0, w: 10.2, h: 22.5 },
      face: { cx: 33.3, cy: 37.3, rw: 3.9, rh: 7.8 },
      presenceFactor: 0.89,
      baseAttention: 76,
      firstSeenOffset: 40,
      detected: true,
    },
    {
      code: "P-08",
      row: "Middle",
      box: { x: 40.8, y: 32.8, w: 9.6, h: 21.5 },
      face: { cx: 45.2, cy: 37.0, rw: 3.8, rh: 7.6 },
      presenceFactor: 0.92,
      baseAttention: 82,
      firstSeenOffset: 15,
      detected: true,
    },
    {
      code: "P-09",
      row: "Middle",
      box: { x: 51.2, y: 34.4, w: 9.0, h: 20.5 },
      face: { cx: 54.7, cy: 39.2, rw: 3.6, rh: 7.2 },
      presenceFactor: 0.56,
      baseAttention: 68,
      firstSeenOffset: 340,
      detected: true,
    },
    {
      code: "P-10",
      row: "Middle",
      box: { x: 63.0, y: 34.0, w: 9.2, h: 20.5 },
      face: { cx: 66.7, cy: 39.0, rw: 3.8, rh: 7.6 },
      presenceFactor: 0.93,
      baseAttention: 85,
      firstSeenOffset: 8,
      detected: true,
    },
    {
      code: "P-11",
      row: "Back",
      box: { x: 59.0, y: 31.0, w: 7.8, h: 14.5 },
      face: { cx: 62.5, cy: 34.4, rw: 3.1, rh: 5.9 },
      presenceFactor: 0.48,
      baseAttention: 61,
      firstSeenOffset: 410,
      detected: false,
    },
    {
      code: "P-12",
      row: "Back",
      box: { x: 69.6, y: 29.8, w: 7.4, h: 15.0 },
      face: { cx: 72.9, cy: 33.4, rw: 3.1, rh: 5.9 },
      presenceFactor: 0.78,
      baseAttention: 73,
      firstSeenOffset: 95,
      detected: true,
    },
    {
      code: "P-13",
      row: "Back",
      box: { x: 75.8, y: 31.8, w: 8.4, h: 16.5 },
      face: { cx: 79.7, cy: 35.8, rw: 3.4, rh: 6.6 },
      presenceFactor: 0.24,
      baseAttention: 54,
      firstSeenOffset: 520,
      detected: false,
    },
  ];

  return layout.map((item, idx) => {
    const dwellSec = Math.round(baseElapsedSec * item.presenceFactor);
    const firstSeenSec = baseElapsedSec > 0 ? Math.min(baseElapsedSec - 30, item.firstSeenOffset) : null;
    const lastSeenSec =
      baseElapsedSec > 0 ? (item.detected ? baseElapsedSec : Math.max(0, baseElapsedSec - 160 - idx * 5)) : null;

    return {
      id: item.code.toLowerCase(),
      anonymousCode: item.code,
      row: item.row,
      box: item.box,
      face: item.face,
      isDetectedNow: item.detected,
      firstSeenSec,
      lastSeenSec,
      dwellSec,
      attentionScore: item.baseAttention,
      postureVariance: 18 + (idx % 5) * 7,
      lastEvent: item.detected ? "Steady forward gaze" : "Out of frame",
    };
  });
}

export function createInitialTimeline(preset: ScenarioPreset): TimelinePoint[] {
  const points: TimelinePoint[] = [];
  const totalMinutes = 15;
  const eventsByMin: Record<number, string> = {
    2: "Session opening & objectives",
    6: "Concept walkthrough",
    10: preset.id === "afternoon-dip" ? "Dense slide sequence" : "Student Q&A check-in",
    14: preset.id === "discussion" ? "Breakout debrief" : "Quick reflection prompt",
  };

  for (let m = 0; m <= totalMinutes; m++) {
    const wave = Math.sin(m * 0.52) * 6 + Math.cos(m * 0.28) * 4;
    const dip = preset.id === "afternoon-dip" && m >= 8 ? -(m - 7) * 1.9 : 0;
    const qaBoost = preset.id !== "afternoon-dip" && m >= 9 && m <= 11 ? 8 : 0;

    const visual = clamp(Math.round(preset.baseVisual + wave * 0.7 + dip * 0.8 + qaBoost * 0.4), 32, 97);
    const audio = clamp(Math.round(preset.baseAudio + wave * 0.9 + dip * 0.9 + qaBoost * 1.0), 28, 96);
    const interaction = clamp(
      Math.round(preset.baseInteraction + Math.sin(m * 0.75) * 8 + dip + qaBoost * 1.3),
      20,
      98
    );
    const engagement = Math.round(visual * 0.45 + audio * 0.35 + interaction * 0.2);
    const activeRatio = clamp(Math.round(80 + Math.sin(m * 0.35) * 6 + (m > 2 ? 4 : -8)), 54, 100);
    const energyDb = Math.round(-36 + (audio / 100) * 20);

    points.push({
      minute: m,
      label: `${String(m).padStart(2, "0")}:00`,
      engagement,
      visual,
      audio,
      interaction,
      activeRatio,
      energyDb,
      event: eventsByMin[m],
    });
  }
  return points;
}

export function createInitialAudioSnapshot(preset: ScenarioPreset): AudioSnapshot {
  const spectrum = Array.from({ length: 24 }, (_, idx) => {
    const center = Math.exp(-Math.pow((idx - 8) / 5.5, 2));
    const secondary = Math.exp(-Math.pow((idx - 15) / 3.5, 2)) * 0.45;
    return Math.min(0.95, Math.max(0.06, (center + secondary) * (preset.baseAudio / 100)));
  });

  return {
    teacherTalkPct: preset.teacherTalkPct,
    studentTalkPct: preset.studentTalkPct,
    silencePct: preset.silencePct,
    crossTalkPct: preset.crossTalkPct,
    avgEnergyDb: Math.round(-36 + (preset.baseAudio / 100) * 18),
    peakEnergyDb: -11,
    rmsLevel: Number((0.28 + (preset.baseAudio / 100) * 0.36).toFixed(2)),
    questionTurns: preset.id === "discussion" ? 14 : preset.id === "afternoon-dip" ? 3 : 8,
    spectrum,
    dominantBand:
      preset.crossTalkPct >= 14
        ? "Cross-talk"
        : preset.studentTalkPct >= 30
        ? "Discussion"
        : preset.silencePct >= 32
        ? "Silence"
        : "Speech",
  };
}

export function computeAttendanceStatus(
  dwellSec: number,
  elapsedSec: number,
  thresholdPct: number
): AttendanceStatus {
  if (elapsedSec <= 0) return "absent";
  const pct = (dwellSec / elapsedSec) * 100;
  if (pct >= thresholdPct) return "present";
  if (pct >= Math.max(20, thresholdPct * 0.45)) return "partial";
  return "absent";
}

export function formatDuration(totalSec: number): string {
  const s = Math.max(0, Math.round(totalSec));
  const mins = Math.floor(s / 60);
  const secs = s % 60;
  return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
}

export function clamp(val: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, val));
}

export function createSampleStoredSessions(): StoredSession[] {
  const lecture = SCENARIO_PRESETS[0];
  const discussion = SCENARIO_PRESETS[1];
  const dip = SCENARIO_PRESETS[3];

  return [
    {
      id: "sess-archive-1",
      title: "Seminar 04: Multimodal Fusion Basics",
      courseCode: "CS-310",
      scenario: "lecture",
      savedAt: "2026-12-18T10:45:00.000Z",
      durationSec: 2700,
      sensorMode: "simulation",
      thresholdPct: 65,
      weights: { visual: 0.45, audio: 0.35, interaction: 0.2 },
      summary: {
        avgEngagement: 77,
        avgVisual: 82,
        avgAudio: 75,
        avgInteraction: 70,
        presentCount: 11,
        partialCount: 1,
        absentCount: 1,
        totalTracked: 13,
      },
      audioProfile: createInitialAudioSnapshot(lecture),
      timeline: createInitialTimeline(lecture),
      attendanceSnapshot: createInitialParticipants(2700).map((p) => {
        const presencePct = Math.round((p.dwellSec / 2700) * 100);
        return {
          anonymousCode: p.anonymousCode,
          row: p.row,
          dwellSec: p.dwellSec,
          presencePct,
          status: computeAttendanceStatus(p.dwellSec, 2700, 65),
        };
      }),
    },
    {
      id: "sess-archive-2",
      title: "Debate Lab: Biometric Consent & Local Inference",
      courseCode: "ETH-204",
      scenario: "discussion",
      savedAt: "2026-12-19T14:20:00.000Z",
      durationSec: 3000,
      sensorMode: "simulation",
      thresholdPct: 65,
      weights: { visual: 0.4, audio: 0.35, interaction: 0.25 },
      summary: {
        avgEngagement: 84,
        avgVisual: 79,
        avgAudio: 86,
        avgInteraction: 88,
        presentCount: 12,
        partialCount: 1,
        absentCount: 0,
        totalTracked: 13,
      },
      audioProfile: createInitialAudioSnapshot(discussion),
      timeline: createInitialTimeline(discussion),
      attendanceSnapshot: createInitialParticipants(3000).map((p) => {
        const presencePct = Math.min(100, Math.round((p.dwellSec / 3000) * 100) + 6);
        const dwellSec = Math.round((presencePct / 100) * 3000);
        return {
          anonymousCode: p.anonymousCode,
          row: p.row,
          dwellSec,
          presencePct,
          status: computeAttendanceStatus(dwellSec, 3000, 65),
        };
      }),
    },
    {
      id: "sess-archive-3",
      title: "Evaluation Lecture: Rubric Reliability",
      courseCode: "DS-215",
      scenario: "afternoon-dip",
      savedAt: "2026-12-20T15:30:00.000Z",
      durationSec: 2400,
      sensorMode: "simulation",
      thresholdPct: 65,
      weights: { visual: 0.45, audio: 0.35, interaction: 0.2 },
      summary: {
        avgEngagement: 56,
        avgVisual: 63,
        avgAudio: 52,
        avgInteraction: 44,
        presentCount: 9,
        partialCount: 2,
        absentCount: 2,
        totalTracked: 13,
      },
      audioProfile: createInitialAudioSnapshot(dip),
      timeline: createInitialTimeline(dip),
      attendanceSnapshot: createInitialParticipants(2400).map((p) => {
        const presencePct = Math.max(18, Math.round((p.dwellSec / 2400) * 100) - 8);
        const dwellSec = Math.round((presencePct / 100) * 2400);
        return {
          anonymousCode: p.anonymousCode,
          row: p.row,
          dwellSec,
          presencePct,
          status: computeAttendanceStatus(dwellSec, 2400, 65),
        };
      }),
    },
  ];
}

export function generateVertexPythonScript(weights: {
  visual: number;
  audio: number;
  interaction: number;
}): string {
  return `"""
ClassPulse AI — Edge-to-Vertex Anonymized Telemetry Pipeline (Reference)
Processes video/audio strictly locally, discards raw frames/waveforms in memory,
and optionally submits ONLY aggregate scalar JSON to Vertex AI / Gemini for
pedagogical reflection.
"""

from __future__ import annotations
import json
import time
from dataclasses import dataclass, asdict
import numpy as np

# Local-only dependencies (not uploaded to cloud)
# pip install opencv-python librosa google-genai

WEIGHTS = {
    "visual": ${weights.visual.toFixed(2)},
    "audio": ${weights.audio.toFixed(2)},
    "interaction": ${weights.interaction.toFixed(2)},
}


@dataclass
class AnonymousWindowMetrics:
    minute: int
    active_ratio_pct: float
    visual_stability_score: float
    audio_energy_db: float
    teacher_talk_pct: float
    student_talk_pct: float
    silence_pct: float
    cross_talk_pct: float
    engagement_index: float


def compute_multimodal_score(visual: float, audio: float, interaction: float) -> float:
    total_w = sum(WEIGHTS.values()) or 1.0
    score = (
        visual * WEIGHTS["visual"]
        + audio * WEIGHTS["audio"]
        + interaction * WEIGHTS["interaction"]
    ) / total_w
    return round(float(np.clip(score, 0.0, 100.0)), 1)


def extract_anonymous_audio_metrics(pcm_samples: np.ndarray, sample_rate: int = 16000) -> dict:
    # Compute RMS loudness without storing or transcribing speech
    rms = float(np.sqrt(np.mean(np.square(pcm_samples)) + 1e-12))
    energy_db = round(max(-80.0, min(0.0, 20.0 * np.log10(rms))), 1)
    # Zero-crossing rate separates unvoiced silence from active speech bands
    zcr = float(np.mean(np.abs(np.diff(np.sign(pcm_samples)))) / 2.0)
    is_active = energy_db > -42.0
    return {"energy_db": energy_db, "zcr": round(zcr, 4), "speech_active": is_active}


def evaluate_attendance_status(dwell_sec: float, session_sec: float, threshold_pct: float = 65.0) -> str:
    if session_sec <= 0:
        return "absent"
    pct = (dwell_sec / session_sec) * 100.0
    if pct >= threshold_pct:
        return "present"
    if pct >= max(20.0, threshold_pct * 0.45):
        return "partial"
    return "absent"


def build_privacy_safe_payload(windows: list[AnonymousWindowMetrics]) -> dict:
    # Guarantees zero images, zero raw audio, zero student names/faces
    return {
        "generated_at": time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime()),
        "privacy_guarantees": {
            "raw_video_transmitted": False,
            "raw_audio_transmitted": False,
            "student_identifiers_transmitted": False,
        },
        "weights": WEIGHTS,
        "timeline": [asdict(w) for w in windows],
    }


def request_vertex_teaching_insights(payload: dict, project_id: str, location: str = "us-central1"):
    from google import genai

    client = genai.Client(vertexai=True, project=project_id, location=location)
    prompt = (
        "Analyze this anonymized classroom telemetry JSON and return concrete, "
        "non-identifying teaching recommendations:\\n"
        + json.dumps(payload, indent=2)
    )
    response = client.models.generate_content(
        model="gemini-2.5-flash",
        contents=prompt,
    )
    return response.text


if __name__ == "__main__":
    sample = [
        AnonymousWindowMetrics(
            minute=5,
            active_ratio_pct=92.3,
            visual_stability_score=81.4,
            audio_energy_db=-22.1,
            teacher_talk_pct=56.0,
            student_talk_pct=24.0,
            silence_pct=16.0,
            cross_talk_pct=4.0,
            engagement_index=compute_multimodal_score(81.4, 76.2, 70.0),
        )
    ]
    print(json.dumps(build_privacy_safe_payload(sample), indent=2))
`;
}

export function downloadTextFile(filename: string, content: string, mimeType: string) {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export function buildAttendanceCsv(
  participants: ParticipantBox[],
  elapsedSec: number,
  thresholdPct: number,
  seatLabels: Record<string, string>
): string {
  const header = [
    "Anonymous_ID",
    "Local_Seat_Label",
    "Row",
    "First_Seen_MMSS",
    "Last_Seen_MMSS",
    "Dwell_Seconds",
    "Presence_Percent",
    "Status",
  ].join(",");

  const rows = participants.map((p) => {
    const pct = elapsedSec > 0 ? Math.min(100, Math.round((p.dwellSec / elapsedSec) * 100)) : 0;
    const status = computeAttendanceStatus(p.dwellSec, elapsedSec, thresholdPct);
    const label = (seatLabels[p.anonymousCode] || "").replace(/"/g, '""');
    return [
      p.anonymousCode,
      `"${label}"`,
      p.row,
      p.firstSeenSec !== null ? formatDuration(p.firstSeenSec) : "--:--",
      p.lastSeenSec !== null ? formatDuration(p.lastSeenSec) : "--:--",
      String(Math.round(p.dwellSec)),
      `${pct}%`,
      status.toUpperCase(),
    ].join(",");
  });

  return [header, ...rows].join("\n");
}
