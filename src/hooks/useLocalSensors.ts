import { useCallback, useEffect, useRef, useState } from "react";

export interface LiveSensorMetrics {
  active: boolean;
  cameraAvailable: boolean;
  micAvailable: boolean;
  error: string | null;
  detectedRegions: Array<{ x: number; y: number; w: number; h: number; score: number }>;
  motionEnergy: number; // 0-100
  visualStability: number; // 0-100
  rmsLevel: number; // 0-1
  energyDb: number; // -80 to 0
  spectrum: number[]; // 24 normalized bins
  dominantBand: "Silence" | "Speech" | "Discussion" | "Cross-talk";
  detectorType: "FaceDetector API" | "Motion Grid";
}

const EMPTY_SPECTRUM = Array.from({ length: 24 }, () => 0.04);

interface NativeFaceDetector {
  detect: (input: HTMLVideoElement | HTMLCanvasElement) => Promise<
    Array<{ boundingBox: { x: number; y: number; width: number; height: number } }>
  >;
}

export function useLocalSensors() {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const prevFrameRef = useRef<Uint8ClampedArray | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const analyserRef = useRef<AnalyserNode | null>(null);
  const freqDataRef = useRef<Uint8Array<ArrayBuffer> | null>(null);
  const timeDataRef = useRef<Uint8Array<ArrayBuffer> | null>(null);
  const timerRef = useRef<number | null>(null);
  const faceDetectorRef = useRef<NativeFaceDetector | null>(null);
  const detectingRef = useRef(false);

  const [metrics, setMetrics] = useState<LiveSensorMetrics>({
    active: false,
    cameraAvailable: false,
    micAvailable: false,
    error: null,
    detectedRegions: [],
    motionEnergy: 0,
    visualStability: 0,
    rmsLevel: 0,
    energyDb: -60,
    spectrum: EMPTY_SPECTRUM,
    dominantBand: "Silence",
    detectorType: "Motion Grid",
  });

  const stopSensors = useCallback(() => {
    if (timerRef.current !== null) {
      window.clearInterval(timerRef.current);
      timerRef.current = null;
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    if (audioCtxRef.current) {
      audioCtxRef.current.close().catch(() => {});
      audioCtxRef.current = null;
    }
    analyserRef.current = null;
    prevFrameRef.current = null;
    faceDetectorRef.current = null;

    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }

    setMetrics((prev) => ({
      ...prev,
      active: false,
      cameraAvailable: false,
      micAvailable: false,
      detectedRegions: [],
      motionEnergy: 0,
      rmsLevel: 0,
      energyDb: -60,
      spectrum: EMPTY_SPECTRUM,
      dominantBand: "Silence",
    }));
  }, []);

  const startSensors = useCallback(async (): Promise<boolean> => {
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      setMetrics((prev) => ({
        ...prev,
        error: "Camera/microphone access is not available in this browser context. Use Simulation Mode instead.",
      }));
      return false;
    }

    stopSensors();

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { width: { ideal: 640 }, height: { ideal: 360 }, facingMode: "user" },
        audio: { echoCancellation: true, noiseSuppression: true },
      });

      streamRef.current = stream;
      const hasVideo = stream.getVideoTracks().length > 0;
      const hasAudio = stream.getAudioTracks().length > 0;

      if (hasVideo && videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play().catch(() => {});
      }

      if (!canvasRef.current) {
        canvasRef.current = document.createElement("canvas");
        canvasRef.current.width = 160;
        canvasRef.current.height = 90;
      }

      let detectorType: "FaceDetector API" | "Motion Grid" = "Motion Grid";
      const win = window as unknown as { FaceDetector?: new (opts?: { fastMode?: boolean }) => NativeFaceDetector };
      if (typeof win.FaceDetector === "function") {
        try {
          faceDetectorRef.current = new win.FaceDetector({ fastMode: true });
          detectorType = "FaceDetector API";
        } catch {
          faceDetectorRef.current = null;
        }
      }

      if (hasAudio) {
        const AudioContextCtor =
          window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
        const ctx = new AudioContextCtor();
        const source = ctx.createMediaStreamSource(stream);
        const analyser = ctx.createAnalyser();
        analyser.fftSize = 128;
        analyser.smoothingTimeConstant = 0.72;
        source.connect(analyser);

        audioCtxRef.current = ctx;
        analyserRef.current = analyser;
        freqDataRef.current = new Uint8Array(new ArrayBuffer(analyser.frequencyBinCount));
        timeDataRef.current = new Uint8Array(new ArrayBuffer(analyser.fftSize));
      }

      setMetrics((prev) => ({
        ...prev,
        active: true,
        cameraAvailable: hasVideo,
        micAvailable: hasAudio,
        error: null,
        detectorType,
      }));

      // Process strictly in memory at ~4 Hz for low CPU footprint
      timerRef.current = window.setInterval(async () => {
        let motionEnergy = 0;
        let regions: Array<{ x: number; y: number; w: number; h: number; score: number }> = [];
        let visualStability = 75;

        const video = videoRef.current;
        const canvas = canvasRef.current;
        if (video && canvas && video.readyState >= 2) {
          const ctx = canvas.getContext("2d", { willReadFrequently: true });
          if (ctx) {
            ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
            const frame = ctx.getImageData(0, 0, canvas.width, canvas.height);
            const data = frame.data;

            if (prevFrameRef.current && prevFrameRef.current.length === data.length) {
              // Divide into 4x2 grid cells for anonymous motion presence detection
              const cols = 4;
              const rows = 2;
              const cellW = canvas.width / cols;
              const cellH = canvas.height / rows;
              const cellSums = new Array(cols * rows).fill(0);
              const cellCounts = new Array(cols * rows).fill(0);
              let totalDiff = 0;

              for (let y = 0; y < canvas.height; y += 2) {
                for (let x = 0; x < canvas.width; x += 2) {
                  const idx = (y * canvas.width + x) * 4;
                  const diff =
                    Math.abs(data[idx] - prevFrameRef.current[idx]) +
                    Math.abs(data[idx + 1] - prevFrameRef.current[idx + 1]) +
                    Math.abs(data[idx + 2] - prevFrameRef.current[idx + 2]);
                  const norm = diff / 3;
                  totalDiff += norm;
                  const c = Math.min(cols - 1, Math.floor(x / cellW));
                  const r = Math.min(rows - 1, Math.floor(y / cellH));
                  cellSums[r * cols + c] += norm;
                  cellCounts[r * cols + c] += 1;
                }
              }

              const sampledPixels = (canvas.width / 2) * (canvas.height / 2);
              const avgDiff = totalDiff / Math.max(1, sampledPixels);
              motionEnergy = Math.min(100, Math.round(avgDiff * 3.8));
              // Moderate calm movement scores highest for attentive viewing
              visualStability = Math.max(35, Math.min(96, Math.round(92 - Math.abs(motionEnergy - 18) * 1.15)));

              if (!faceDetectorRef.current) {
                for (let r = 0; r < rows; r++) {
                  for (let c = 0; c < cols; c++) {
                    const i = r * cols + c;
                    const cellAvg = cellSums[i] / Math.max(1, cellCounts[i]);
                    if (cellAvg > 7.5) {
                      regions.push({
                        x: (c / cols) * 100 + 2,
                        y: (r / rows) * 100 + 4,
                        w: 100 / cols - 4,
                        h: 100 / rows - 8,
                        score: Math.min(99, Math.round(55 + cellAvg * 2.1)),
                      });
                    }
                  }
                }
              }
            }
            prevFrameRef.current = new Uint8ClampedArray(data);

            if (faceDetectorRef.current && !detectingRef.current) {
              detectingRef.current = true;
              try {
                const faces = await faceDetectorRef.current.detect(video);
                const vw = video.videoWidth || 640;
                const vh = video.videoHeight || 360;
                regions = faces.map((f) => ({
                  x: Math.max(0, (f.boundingBox.x / vw) * 100),
                  y: Math.max(0, (f.boundingBox.y / vh) * 100),
                  w: Math.min(100, (f.boundingBox.width / vw) * 100),
                  h: Math.min(100, (f.boundingBox.height / vh) * 100),
                  score: 94,
                }));
              } catch {
                // Keep empty if detection hiccups on a frame
              } finally {
                detectingRef.current = false;
              }
            }
          }
        }

        let rmsLevel = 0;
        let energyDb = -60;
        let spectrum = EMPTY_SPECTRUM;
        let dominantBand: "Silence" | "Speech" | "Discussion" | "Cross-talk" = "Silence";

        if (analyserRef.current && freqDataRef.current && timeDataRef.current) {
          const analyser = analyserRef.current;
          analyser.getByteFrequencyData(freqDataRef.current);
          analyser.getByteTimeDomainData(timeDataRef.current);

          let sumSq = 0;
          for (let i = 0; i < timeDataRef.current.length; i++) {
            const centered = (timeDataRef.current[i] - 128) / 128;
            sumSq += centered * centered;
          }
          rmsLevel = Math.min(1, Math.sqrt(sumSq / timeDataRef.current.length) * 2.2);
          energyDb = Math.max(-72, Math.min(0, Math.round(20 * Math.log10(Math.max(rmsLevel, 0.00025)))));

          const binCount = freqDataRef.current.length;
          const step = Math.max(1, Math.floor(binCount / 24));
          spectrum = Array.from({ length: 24 }, (_, idx) => {
            const v = freqDataRef.current ? freqDataRef.current[Math.min(binCount - 1, idx * step)] : 0;
            return Math.max(0.04, Math.min(1, v / 255));
          });

          const highBandEnergy = spectrum.slice(14).reduce((a, b) => a + b, 0) / 10;
          if (rmsLevel < 0.05) dominantBand = "Silence";
          else if (highBandEnergy > 0.48 && rmsLevel > 0.35) dominantBand = "Cross-talk";
          else if (rmsLevel > 0.24) dominantBand = "Discussion";
          else dominantBand = "Speech";
        }

        setMetrics((prev) => ({
          ...prev,
          motionEnergy,
          visualStability,
          detectedRegions: regions,
          rmsLevel,
          energyDb,
          spectrum,
          dominantBand,
        }));
      }, 260);

      return true;
    } catch (err) {
      const msg =
        err instanceof Error
          ? err.name === "NotAllowedError"
            ? "Camera/microphone permission was denied. You can continue using Simulation Mode with full analytics."
            : err.message
          : "Unable to access local camera or microphone.";
      setMetrics((prev) => ({
        ...prev,
        active: false,
        error: msg,
      }));
      return false;
    }
  }, [stopSensors]);

  useEffect(() => {
    return () => {
      stopSensors();
    };
  }, [stopSensors]);

  const attachVideoElement = useCallback((el: HTMLVideoElement | null) => {
    videoRef.current = el;
    if (el && streamRef.current && el.srcObject !== streamRef.current) {
      el.srcObject = streamRef.current;
      el.play().catch(() => {});
    }
  }, []);

  return {
    videoRef,
    attachVideoElement,
    metrics,
    startSensors,
    stopSensors,
  };
}
