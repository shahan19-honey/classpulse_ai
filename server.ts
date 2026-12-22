import dotenv from "dotenv";
import express from "express";
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import { GoogleGenAI } from "@google/genai";

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);
const isProduction = process.env.NODE_ENV === "production";

const app = express();
app.use(express.json({ limit: "256kb" }));

function getGeminiClient() {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === "MY_GEMINI_API_KEY") {
    return null;
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: { headers: { "User-Agent": "aistudio-build" } },
  });
}

function clampNumber(val: unknown, min: number, max: number, fallback: number): number {
  const num = Number(val);
  if (!Number.isFinite(num)) return fallback;
  return Math.max(min, Math.min(max, Math.round(num * 100) / 100));
}

function sanitizeShortText(val: unknown, maxLen: number, fallback = ""): string {
  if (typeof val !== "string") return fallback;
  return val.replace(/[\r\n\t]+/g, " ").trim().slice(0, maxLen);
}

interface SanitizedTimelinePoint {
  minute: number;
  engagement: number;
  visual: number;
  audio: number;
  interaction: number;
  activeRatio: number;
  event?: string;
}

interface SanitizedTelemetry {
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
  weights: { visual: number; audio: number; interaction: number };
  audioProfile: {
    teacherTalkPct: number;
    studentTalkPct: number;
    silencePct: number;
    crossTalkPct: number;
    avgEnergyDb: number;
    questionTurns: number;
  };
  timeline: SanitizedTimelinePoint[];
  privacyGuarantees: {
    rawVideoTransmitted: false;
    rawAudioTransmitted: false;
    studentIdentifiersTransmitted: false;
  };
}

// Explicit allowlist sanitizer enforces privacy-by-design: no names, raw frames, or audio leave the browser.
function sanitizeTelemetry(raw: unknown): SanitizedTelemetry {
  const obj = raw && typeof raw === "object" ? (raw as Record<string, unknown>) : {};
  const weightsObj =
    obj.weights && typeof obj.weights === "object"
      ? (obj.weights as Record<string, unknown>)
      : {};
  const audioObj =
    obj.audioProfile && typeof obj.audioProfile === "object"
      ? (obj.audioProfile as Record<string, unknown>)
      : {};

  const timelineRaw = Array.isArray(obj.timeline) ? obj.timeline.slice(-60) : [];
  const timeline: SanitizedTimelinePoint[] = timelineRaw.map((pt, idx) => {
    const p = pt && typeof pt === "object" ? (pt as Record<string, unknown>) : {};
    const entry: SanitizedTimelinePoint = {
      minute: clampNumber(p.minute, 0, 240, idx),
      engagement: clampNumber(p.engagement, 0, 100, 0),
      visual: clampNumber(p.visual, 0, 100, 0),
      audio: clampNumber(p.audio, 0, 100, 0),
      interaction: clampNumber(p.interaction, 0, 100, 0),
      activeRatio: clampNumber(p.activeRatio, 0, 100, 0),
    };
    const ev = sanitizeShortText(p.event, 80);
    if (ev) entry.event = ev;
    return entry;
  });

  return {
    sessionTitle: sanitizeShortText(obj.sessionTitle, 100, "Classroom Session"),
    scenario: sanitizeShortText(obj.scenario, 60, "Interactive Lecture"),
    durationMinutes: clampNumber(obj.durationMinutes, 0.5, 240, 15),
    totalTracked: Math.round(clampNumber(obj.totalTracked, 0, 200, 13)),
    presentCount: Math.round(clampNumber(obj.presentCount, 0, 200, 0)),
    partialCount: Math.round(clampNumber(obj.partialCount, 0, 200, 0)),
    absentCount: Math.round(clampNumber(obj.absentCount, 0, 200, 0)),
    attendanceThresholdPct: clampNumber(obj.attendanceThresholdPct, 10, 95, 65),
    avgEngagement: clampNumber(obj.avgEngagement, 0, 100, 0),
    avgVisualScore: clampNumber(obj.avgVisualScore, 0, 100, 0),
    avgAudioScore: clampNumber(obj.avgAudioScore, 0, 100, 0),
    avgInteractionScore: clampNumber(obj.avgInteractionScore, 0, 100, 0),
    weights: {
      visual: clampNumber(weightsObj.visual, 0, 1, 0.45),
      audio: clampNumber(weightsObj.audio, 0, 1, 0.35),
      interaction: clampNumber(weightsObj.interaction, 0, 1, 0.2),
    },
    audioProfile: {
      teacherTalkPct: clampNumber(audioObj.teacherTalkPct, 0, 100, 55),
      studentTalkPct: clampNumber(audioObj.studentTalkPct, 0, 100, 20),
      silencePct: clampNumber(audioObj.silencePct, 0, 100, 20),
      crossTalkPct: clampNumber(audioObj.crossTalkPct, 0, 100, 5),
      avgEnergyDb: clampNumber(audioObj.avgEnergyDb, -80, 0, -28),
      questionTurns: Math.round(clampNumber(audioObj.questionTurns, 0, 500, 0)),
    },
    timeline,
    privacyGuarantees: {
      rawVideoTransmitted: false,
      rawAudioTransmitted: false,
      studentIdentifiersTransmitted: false,
    },
  };
}

function formatGeminiError(err: unknown): { status: number; message: string } {
  const e = err as { status?: number; message?: string; code?: string };
  const rawMessage = typeof e?.message === "string" ? e.message : "Unknown upstream API error.";
  const status = typeof e?.status === "number" ? e.status : 500;

  if (
    status === 400 &&
    (rawMessage.includes("API_KEY_INVALID") || rawMessage.toLowerCase().includes("api key"))
  ) {
    return {
      status: 400,
      message:
        "The configured Gemini API key appears invalid. Please verify it in Settings > Secrets.",
    };
  }
  if (status === 403 || rawMessage.includes("PERMISSION_DENIED")) {
    return {
      status: 403,
      message:
        "Access to the Gemini API was denied. Please check your API key permissions in Settings > Secrets.",
    };
  }
  if (status === 429 || rawMessage.includes("RESOURCE_EXHAUSTED")) {
    return {
      status: 429,
      message:
        "Gemini API quota has been reached for this key. Please retry shortly or check your billing quota in Settings > Secrets.",
    };
  }
  return {
    status: status >= 400 && status < 600 ? status : 500,
    message: rawMessage,
  };
}

const DEFAULT_SYSTEM_INSTRUCTION = `You are ClassPulse AI, an objective, privacy-preserving pedagogical analytics advisor.
You receive ONLY anonymized, aggregated classroom telemetry (no names, faces, video frames, or audio transcripts).
Analyze the session dynamics with academic rigor:
- Identify concrete attention fluctuations and correlate them with acoustic balance (teacher talk vs student talk vs silence vs cross-talk) and session events.
- Never claim knowledge of individual students or diagnose learning disabilities.
- Produce practical, immediately actionable teaching recommendations grounded directly in the observed numbers.
- Avoid hype, vague filler, or generic praise. State uncertainty explicitly when sample durations are short.`;

app.get("/api/health", (_req, res) => {
  res.json({
    ok: true,
    geminiConfigured: Boolean(getGeminiClient()),
  });
});

app.post("/api/insights/generate", async (req, res) => {
  const ai = getGeminiClient();
  if (!ai) {
    res.status(503).json({
      error:
        "Gemini API key is not configured on the server. Please add GEMINI_API_KEY in Settings > Secrets to generate AI teaching insights.",
    });
    return;
  }

  try {
    const telemetry = sanitizeTelemetry(req.body?.telemetry);
    const customSystemInstruction = sanitizeShortText(req.body?.systemInstruction, 2400);
    const educatorFocus = sanitizeShortText(req.body?.educatorFocus, 500);

    const prompt = [
      "Analyze the following anonymized classroom telemetry payload and produce structured teaching insights.",
      educatorFocus ? `Educator focus question: ${educatorFocus}` : "",
      "Anonymized telemetry JSON:",
      JSON.stringify(telemetry, null, 2),
    ]
      .filter(Boolean)
      .join("\n\n");

    const interaction = await ai.interactions.create({
      model: "gemini-helium",
      system_instruction: customSystemInstruction || DEFAULT_SYSTEM_INSTRUCTION,
      input: prompt,
      store: false,
      response_format: {
        type: "text",
        mime_type: "application/json",
        schema: {
          type: "object",
          properties: {
            executiveSummary: {
              type: "string",
              description: "Concise 2-3 sentence synthesis of overall session dynamics.",
            },
            engagementDiagnosis: {
              type: "string",
              description:
                "Analytical interpretation of how visual stability, acoustic turn-taking, and interaction scores interacted.",
            },
            attentionPatterns: {
              type: "array",
              description: "2-4 observed timeline patterns grounded in the numbers.",
              items: {
                type: "object",
                properties: {
                  window: { type: "string", description: "Time window e.g. Min 0-12" },
                  observation: { type: "string" },
                  likelyCause: { type: "string" },
                  confidence: { type: "string", enum: ["high", "medium", "low"] },
                },
                required: ["window", "observation", "likelyCause", "confidence"],
              },
            },
            recommendations: {
              type: "array",
              description: "3-4 concrete, actionable teaching interventions.",
              items: {
                type: "object",
                properties: {
                  title: { type: "string" },
                  timing: { type: "string", description: "When to apply it e.g. Next session opening" },
                  action: { type: "string" },
                  expectedImpact: { type: "string" },
                  priority: { type: "string", enum: ["high", "medium", "low"] },
                },
                required: ["title", "timing", "action", "expectedImpact", "priority"],
              },
            },
            privacyAuditNote: {
              type: "string",
              description:
                "One-sentence confirmation of which anonymized aggregate metrics were used and that no personal identifiers were inspected.",
            },
            limitations: {
              type: "string",
              description:
                "Honest caveat noting confidence limits (e.g., observational signals do not equal comprehension).",
            },
          },
          required: [
            "executiveSummary",
            "engagementDiagnosis",
            "attentionPatterns",
            "recommendations",
            "privacyAuditNote",
            "limitations",
          ],
        },
      },
    });

    const rawText = interaction.output_text?.trim();
    if (!rawText) {
      res.status(502).json({ error: "Gemini returned an empty response. Please try again." });
      return;
    }

    let parsed: Record<string, unknown>;
    try {
      parsed = JSON.parse(rawText);
    } catch {
      res.status(502).json({
        error: "Gemini returned non-JSON output. Please try regenerating insights.",
      });
      return;
    }

    res.json({
      insight: parsed,
      sanitizedPayload: telemetry,
      model: "gemini-helium",
      generatedAt: new Date().toISOString(),
    });
  } catch (err) {
    const formatted = formatGeminiError(err);
    res.status(formatted.status).json({ error: formatted.message });
  }
});

app.post("/api/insights/ask", async (req, res) => {
  const ai = getGeminiClient();
  if (!ai) {
    res.status(503).json({
      error:
        "Gemini API key is not configured on the server. Please add GEMINI_API_KEY in Settings > Secrets.",
    });
    return;
  }

  const question = sanitizeShortText(req.body?.question, 800);
  if (!question) {
    res.status(400).json({ error: "Please enter a question about the session." });
    return;
  }

  try {
    const telemetry = sanitizeTelemetry(req.body?.telemetry);
    const historyRaw = Array.isArray(req.body?.history) ? req.body.history.slice(-6) : [];
    const historyLines = historyRaw
      .map((item: unknown) => {
        const entry = item && typeof item === "object" ? (item as Record<string, unknown>) : {};
        const role = entry.role === "assistant" ? "Advisor" : "Educator";
        const content = sanitizeShortText(entry.content, 1000);
        return content ? `${role}: ${content}` : "";
      })
      .filter(Boolean)
      .join("\n");

    const prompt = [
      "Current anonymized session telemetry:",
      JSON.stringify(telemetry),
      historyLines ? `Prior Q&A:\n${historyLines}` : "",
      `Educator question: ${question}`,
      "Answer clearly in 3-5 concise sentences grounded in the telemetry. State if the data cannot confirm a causal claim.",
    ]
      .filter(Boolean)
      .join("\n\n");

    const interaction = await ai.interactions.create({
      model: "gemini-helium",
      system_instruction: DEFAULT_SYSTEM_INSTRUCTION,
      input: prompt,
      store: false,
      generation_config: {
        thinking_level: "low",
      },
    });

    const answer = interaction.output_text?.trim();
    if (!answer) {
      res.status(502).json({ error: "No response received from Gemini." });
      return;
    }

    res.json({
      answer,
      model: "gemini-helium",
      timestamp: new Date().toISOString(),
    });
  } catch (err) {
    const formatted = formatGeminiError(err);
    res.status(formatted.status).json({ error: formatted.message });
  }
});

async function startServer() {
  if (!isProduction) {
    const { createServer } = await import("vite");
    const vite = await createServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, "dist");
    app.use(express.static(distPath));
    app.get("*", (req, res, next) => {
      if (req.path.startsWith("/api/")) {
        next();
        return;
      }
      const indexFile = path.join(distPath, "index.html");
      if (fs.existsSync(indexFile)) {
        res.sendFile(indexFile);
      } else {
        res.status(404).send("Build output not found.");
      }
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`ClassPulse AI server listening on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error("Failed to start server:", err);
  process.exit(1);
});
