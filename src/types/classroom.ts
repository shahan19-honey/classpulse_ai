export type NavView =
  | "overview"
  | "multimodal"
  | "attendance"
  | "engagement"
  | "insights"
  | "sessions";

export type SensorMode = "simulation" | "live";

export type ScenarioId = "lecture" | "discussion" | "lab" | "afternoon-dip";

export type AttendanceStatus = "present" | "partial" | "absent";

export interface ParticipantBox {
  id: string;
  anonymousCode: string;
  row: "Front" | "Middle" | "Back";
  // Normalized percentages (0-100) for classroom simulation view overlay
  box: { x: number; y: number; w: number; h: number };
  face: { cx: number; cy: number; rw: number; rh: number };
  isDetectedNow: boolean;
  firstSeenSec: number | null;
  lastSeenSec: number | null;
  dwellSec: number;
  attentionScore: number; // 0-100 local estimate (non-persistent)
  postureVariance: number; // 0-100 movement activity
  lastEvent: string;
}

export interface TimelinePoint {
  minute: number;
  label: string;
  engagement: number;
  visual: number;
  audio: number;
  interaction: number;
  activeRatio: number; // % detected participants
  energyDb: number;
  event?: string;
}

export interface AudioSnapshot {
  teacherTalkPct: number;
  studentTalkPct: number;
  silencePct: number;
  crossTalkPct: number;
  avgEnergyDb: number;
  peakEnergyDb: number;
  rmsLevel: number; // 0-1
  questionTurns: number;
  spectrum: number[]; // 24 frequency bins (0-1)
  dominantBand: "Silence" | "Speech" | "Discussion" | "Cross-talk";
}

export interface FusionWeights {
  visual: number;
  audio: number;
  interaction: number;
}

export interface AnonymizedTelemetryPayload {
  sessionTitle: string;
  scenario: string;
  durationMinutes: number;
  totalTracked: number;
  presentCount: number;
  partialCount: number;
  absentCount: number;
  attendanceThresholdPct: number;
  avgEngagement: number;
  avgVisualScore: number;
  avgAudioScore: number;
  avgInteractionScore: number;
  weights: FusionWeights;
  audioProfile: {
    teacherTalkPct: number;
    studentTalkPct: number;
    silencePct: number;
    crossTalkPct: number;
    avgEnergyDb: number;
    questionTurns: number;
  };
  timeline: Array<{
    minute: number;
    engagement: number;
    visual: number;
    audio: number;
    interaction: number;
    activeRatio: number;
    event?: string;
  }>;
  privacyGuarantees: {
    rawVideoTransmitted: false;
    rawAudioTransmitted: false;
    studentIdentifiersTransmitted: false;
  };
}

export interface AttentionPattern {
  window: string;
  observation: string;
  likelyCause: string;
  confidence: "high" | "medium" | "low";
}

export interface TeachingRecommendation {
  title: string;
  timing: string;
  action: string;
  expectedImpact: string;
  priority: "high" | "medium" | "low";
}

export interface GeneratedInsight {
  executiveSummary: string;
  engagementDiagnosis: string;
  attentionPatterns: AttentionPattern[];
  recommendations: TeachingRecommendation[];
  privacyAuditNote: string;
  limitations: string;
}

export interface InsightEvaluation {
  insightId: string;
  relevance: number; // 1-5
  consistency: number; // 1-5
  actionability: number; // 1-5
  privacyCompliance: number; // 1-5
  notes: string;
  evaluatedAt: string;
}

export interface InsightRecord {
  id: string;
  sessionTitle: string;
  generatedAt: string;
  model: string;
  promptUsed: string;
  sanitizedPayload: AnonymizedTelemetryPayload;
  insight: GeneratedInsight;
  evaluation?: InsightEvaluation;
}

export interface StoredSession {
  id: string;
  title: string;
  courseCode: string;
  scenario: ScenarioId;
  savedAt: string;
  durationSec: number;
  sensorMode: SensorMode;
  thresholdPct: number;
  weights: FusionWeights;
  summary: {
    avgEngagement: number;
    avgVisual: number;
    avgAudio: number;
    avgInteraction: number;
    presentCount: number;
    partialCount: number;
    absentCount: number;
    totalTracked: number;
  };
  audioProfile: AudioSnapshot;
  timeline: TimelinePoint[];
  attendanceSnapshot: Array<{
    anonymousCode: string;
    row: string;
    dwellSec: number;
    presencePct: number;
    status: AttendanceStatus;
  }>;
}

export interface AdvisorMessage {
  id: string;
  role: "user" | "assistant";
  content: string;
  timestamp: string;
}

export interface ClassroomEventInjection {
  id: string;
  label: string;
  description: string;
  visualDelta: number;
  audioDelta: number;
  interactionDelta: number;
  studentTalkBoost: number;
  crossTalkBoost: number;
  silenceBoost: number;
}
