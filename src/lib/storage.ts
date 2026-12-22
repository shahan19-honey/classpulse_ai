import type { InsightRecord, StoredSession } from "../types/classroom";
import { createSampleStoredSessions, DEFAULT_SYSTEM_PROMPT } from "./classroomData";

const KEYS = {
  sessions: "classpulse_sessions_v1",
  insights: "classpulse_insights_v1",
  seatLabels: "classpulse_seat_labels_v1",
  systemPrompt: "classpulse_system_prompt_v1",
};

function safeRead<T>(key: string, fallback: T): T {
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function safeWrite(key: string, value: unknown): void {
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Ignore storage quota errors in restricted iframe environments
  }
}

export function loadStoredSessions(): StoredSession[] {
  const existing = safeRead<StoredSession[] | null>(KEYS.sessions, null);
  if (existing && Array.isArray(existing)) {
    return existing;
  }
  const seeded = createSampleStoredSessions();
  safeWrite(KEYS.sessions, seeded);
  return seeded;
}

export function saveStoredSessions(sessions: StoredSession[]): void {
  safeWrite(KEYS.sessions, sessions);
}

export function loadStoredInsights(): InsightRecord[] {
  return safeRead<InsightRecord[]>(KEYS.insights, []);
}

export function saveStoredInsights(insights: InsightRecord[]): void {
  safeWrite(KEYS.insights, insights);
}

export function loadSeatLabels(): Record<string, string> {
  return safeRead<Record<string, string>>(KEYS.seatLabels, {});
}

export function saveSeatLabels(labels: Record<string, string>): void {
  safeWrite(KEYS.seatLabels, labels);
}

export function loadSystemPrompt(): string {
  try {
    return window.localStorage.getItem(KEYS.systemPrompt) || DEFAULT_SYSTEM_PROMPT;
  } catch {
    return DEFAULT_SYSTEM_PROMPT;
  }
}

export function saveSystemPrompt(prompt: string): void {
  try {
    window.localStorage.setItem(KEYS.systemPrompt, prompt);
  } catch {
    // Ignore storage write errors
  }
}

export function clearAllLocalData(): void {
  Object.values(KEYS).forEach((k) => {
    try {
      window.localStorage.removeItem(k);
    } catch {
      // Ignore
    }
  });
}
