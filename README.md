# ClassPulse AI

**A Privacy-Preserving Multimodal Attendance and Classroom Engagement Intelligence Agent**

ClassPulse AI is an offline-first classroom intelligence application that automates attendance tracking, analyzes visual and acoustic engagement patterns locally in the browser, and produces structured, human-evaluated teaching insights using anonymized aggregate telemetry.

## Live Demo

- **Frontend URL (Shared):** [https://ais-pre-dj43t4vfxb32ycradofi63-1035623629872.asia-east1.run.app](https://ais-pre-dj43t4vfxb32ycradofi63-1035623629872.asia-east1.run.app)
- **Development Preview URL:** [https://ais-dev-dj43t4vfxb32ycradofi63-1035623629872.asia-east1.run.app](https://ais-dev-dj43t4vfxb32ycradofi63-1035623629872.asia-east1.run.app)

> The live workspace boots directly into an interactive classroom simulation with no camera or microphone permissions required. You can switch to live local browser sensors at any time from the Attendance Tracker or Engagement & Audio modules.

## Privacy-by-Design Architecture

- **On-device media processing:** Raw camera frames and microphone audio waveforms are processed strictly in browser memory (Canvas + Web Audio `AnalyserNode`) and discarded immediately after extracting numeric metrics.
- **Face anonymization:** Targeted privacy blur masks cover detected regions by default during classroom monitoring.
- **Local-only persistence:** Attendance snapshots, optional seat labels, custom prompt templates, and rubric evaluations are stored in browser `localStorage`.
- **Anonymized AI insights boundary:** When generating teaching briefs or asking follow-up questions, the Express backend applies an explicit allowlist sanitizer that strips any non-aggregate fields so only scalar counts, acoustic ratios, and timeline scores leave the client.

## Curriculum Modules & Features

1. **01. Multimodal Signal Fusion Lab** (`Objective 1`)
   - Interactive architectural flow diagram linking Computer Vision, Acoustic Signal FFT, Interaction Rhythm, Weighted Fusion, Privacy Gate, and Teaching Agent.
   - Live weight sliders that recalculate the composite engagement index and full timeline synchronously.
   - Classroom event injection buttons (*Student Q&A Burst*, *Silent Reading*, *Slide Transition*, *Side Chatter Spike*) to inspect multimodal behavior.

2. **02. Automated Attendance Tracker** (`Objective 2`)
   - Switch between **Simulation Mode** (with 13 pre-aligned anonymous bounding boxes) and **Live Local Camera** (`FaceDetector` API when available, with automatic motion-grid fallback).
   - Toggleable face privacy blur overlay and clickable participant boxes to simulate entries and exits.
   - Configurable presence-duration threshold rules (*Present*, *Partial / Late*, *Absent*), optional local-only seat aliases, search/filter controls, and CSV export.

3. **03. Engagement & Audio Analytics** (`Objective 3`)
   - Real-time 24-band FFT audio spectrum visualizer and talk-time balance breakdown (*Instructor*, *Students*, *Silence*, *Cross-talk*).
   - Interactive multi-series timeline chart with hover crosshairs, event markers, and spatial row attention bars.
   - Four classroom scenario presets (*Interactive Lecture*, *Group Discussion*, *Lab Workshop*, *Mid-Afternoon Dip*).
   - Downloadable **Vertex AI / GCP Python reference pipeline** (`classpulse_edge_vertex_pipeline.py`) dynamically synced to your active fusion weights.

4. **04. Teaching Insights & AI Governance** (`Objective 4`)
   - Server-side Gemini teaching brief generator producing structured executive summaries, attention pattern diagnoses, prioritized recommendations, privacy audit notes, and explicit limitations.
   - Follow-up telemetry Q&A chat grounded in anonymized session data.
   - **Prompt Studio** for customizing system instructions and a **Payload Audit** inspector showing the exact outbound JSON.
   - Human-in-the-loop **Governance Evaluation Rubric** (Relevance, Consistency, Actionability, Privacy Governance, 1–5 scale) saved locally.

5. **05. Session Archive & Export** (`Objective 5`)
   - Save current session snapshots to browser `localStorage`.
   - Side-by-side **Session Comparison Matrix** computing deltas across engagement, audio balance, and attendance.
   - Export individual or complete session archives as JSON, and clear local storage with two-step confirmation.

## Tech Stack

- **Frontend:** React 19, TypeScript, Vite 8, Tailwind CSS v4, Lucide React
- **Local Sensors:** HTML5 MediaDevices (`getUserMedia`), Canvas 2D Motion/FaceDetector API, Web Audio API (`AnalyserNode`)
- **Backend:** Node.js 22+, Express 4, `@google/genai` SDK (server-side Interactions API using `gemini-helium` with `store: false`)
- **Persistence:** Browser `localStorage` (offline-first)

## Project Structure

```text
├── .env.example                 # Required environment variable names
├── index.html                   # App entry point & typography imports
├── metadata.json                # Application metadata and permissions
├── package.json                 # Scripts and dependencies
├── server.ts                    # Express server + sanitized Gemini API routes
├── vite.config.ts               # Vite configuration
└── src/
    ├── App.tsx                  # Workspace shell, sidebar, tick loop, state wiring
    ├── index.css                # Tailwind v4 theme & custom slider styles
    ├── main.tsx                 # React mount point
    ├── assets/images/           # Generated simulation backdrop & instructor avatar
    ├── components/
    │   ├── AttendanceView.tsx   # Objective 2: Attendance & privacy-blur stage
    │   ├── Charts.tsx           # SVG timeline, FFT spectrum, balance bar, flow diagram
    │   ├── EngagementView.tsx   # Objective 3: Audio analytics & Python export
    │   ├── InsightsView.tsx     # Objective 4: Gemini studio, payload audit & rubric
    │   ├── MultimodalLabView.tsx# Objective 1: Signal fusion lab & event injection
    │   ├── OverviewView.tsx     # Integrated summary dashboard
    │   └── SessionsView.tsx     # Objective 5: Archive, compare & export
    ├── hooks/
    │   └── useLocalSensors.ts   # In-memory webcam & Web Audio processing hook
    ├── lib/
    │   ├── classroomData.ts     # Scenario presets, coordinates, CSV & Python helpers
    │   └── storage.ts           # Safe localStorage read/write utilities
    └── types/
        └── classroom.ts         # Shared TypeScript interfaces
```

## Local Setup

1. **Install dependencies** (requires Node.js 22+):
   ```bash
   npm install
   ```

2. **Configure environment variables:**
   Copy `.env.example` to `.env` and add your server-side Gemini API key:
   ```bash
   cp .env.example .env
   ```
   ```env
   GEMINI_API_KEY="your_gemini_api_key_here"
   APP_URL="http://localhost:3000"
   ```

3. **Run in development mode:**
   ```bash
   npm run dev
   ```
   Open [http://localhost:3000](http://localhost:3000) in your browser.

4. **Type-check & build for production:**
   ```bash
   npm run lint
   npm run build
   NODE_ENV=production npm start
   ```

## License

Apache-2.0
