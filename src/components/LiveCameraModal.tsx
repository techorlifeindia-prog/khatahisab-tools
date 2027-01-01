// [TL-CAMERA-F-CM: Live Webcam / Selfie Capture Modal]
"use client";

import { useEffect, useRef, useState } from "react";
import { Camera, RefreshCw, Upload, X } from "lucide-react";
import ModalPortal from "@/components/ModalPortal";

interface Props {
  open: boolean;
  title?: string;
  facingMode?: "user" | "environment";
  autoCaptureMs?: number;
  keepOpen?: boolean;
  busy?: boolean;
  onCapture: (dataUrl: string) => void;
  onClose: () => void;
}

export default function LiveCameraModal({
  open,
  title = "Take Face Photo",
  facingMode = "user",
  autoCaptureMs,
  keepOpen = false,
  busy = false,
  onCapture,
  onClose,
}: Props) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const lastFrameRef = useRef<Uint8ClampedArray | null>(null);
  const [error, setError] = useState("");
  const [ready, setReady] = useState(false);
  const [scanTick, setScanTick] = useState(0);
  const [retryTick, setRetryTick] = useState(0);

  useEffect(() => {
    if (!open) return;
    let stream: MediaStream | null = null;
    let cancelled = false;
    navigator.mediaDevices
      ?.getUserMedia({ video: { facingMode }, audio: false })
      .then((s) => {
        if (cancelled) {
          s.getTracks().forEach((t) => t.stop());
          return;
        }
        stream = s;
        if (videoRef.current) {
          videoRef.current.srcObject = s;
          setReady(true);
          setError("");
        }
      })
      .catch(() => {
        if (!cancelled) setError("Camera unavailable — please allow permission or upload a photo.");
      });
    return () => {
      cancelled = true;
      setReady(false);
      setScanTick(0);
      lastFrameRef.current = null;
      stream?.getTracks().forEach((t) => t.stop());
    };
  }, [open, facingMode, retryTick]);

  useEffect(() => {
    if (!open || !ready || !autoCaptureMs || busy) return;
    const sampleTiny = (v: HTMLVideoElement) => {
      const c = document.createElement("canvas");
      c.width = 16;
      c.height = 16;
      const g = c.getContext("2d");
      if (!g) return null;
      g.drawImage(v, 0, 0, 16, 16);
      return g.getImageData(0, 0, 16, 16).data;
    };
    const triggerSnap = (v: HTMLVideoElement) => {
      const scale = Math.min(1, 320 / Math.max(v.videoWidth, v.videoHeight));
      const canvas = document.createElement("canvas");
      canvas.width = Math.round(v.videoWidth * scale);
      canvas.height = Math.round(v.videoHeight * scale);
      canvas.getContext("2d")?.drawImage(v, 0, 0, canvas.width, canvas.height);
      lastFrameRef.current = sampleTiny(v);
      onCapture(canvas.toDataURL("image/jpeg", 0.65));
      if (keepOpen) setScanTick((c) => c + 1);
      else onClose();
    };
    if (scanTick === 0) {
      const t = setTimeout(() => {
        if (videoRef.current?.videoWidth) triggerSnap(videoRef.current);
      }, autoCaptureMs);
      return () => clearTimeout(t);
    }
    if (!keepOpen) return;
    const id = setInterval(() => {
      const v = videoRef.current;
      if (!v || !v.videoWidth || !lastFrameRef.current) return;
      const cur = sampleTiny(v);
      if (!cur) return;
      let diff = 0;
      for (let i = 0; i < cur.length; i += 4) {
        diff += Math.abs(cur[i] - lastFrameRef.current[i]) + Math.abs(cur[i + 1] - lastFrameRef.current[i + 1]) + Math.abs(cur[i + 2] - lastFrameRef.current[i + 2]);
      }
      if (diff / (256 * 3) > 22) triggerSnap(v);
    }, 600);
    return () => clearInterval(id);
  }, [open, ready, autoCaptureMs, busy, scanTick, keepOpen, onCapture, onClose]);

  if (!open) return null;

  const handleCapture = () => {
    const v = videoRef.current;
    if (!v || !v.videoWidth || busy) return;
    const scale = Math.min(1, 480 / Math.max(v.videoWidth, v.videoHeight));
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(v.videoWidth * scale);
    canvas.height = Math.round(v.videoHeight * scale);
    canvas.getContext("2d")?.drawImage(v, 0, 0, canvas.width, canvas.height);
    onCapture(canvas.toDataURL("image/jpeg", 0.72));
    if (keepOpen) {
      setScanTick((c) => c + 1);
    } else {
      onClose();
    }
  };

  const handleFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      const scale = Math.min(1, 480 / Math.max(img.width, img.height));
      const canvas = document.createElement("canvas");
      canvas.width = Math.round(img.width * scale);
      canvas.height = Math.round(img.height * scale);
      canvas.getContext("2d")?.drawImage(img, 0, 0, canvas.width, canvas.height);
      URL.revokeObjectURL(url);
      onCapture(canvas.toDataURL("image/jpeg", 0.72));
      onClose();
    };
    img.src = url;
  };

  return (
    <ModalPortal>
      <div
        className="fixed inset-0 z-[140] flex items-center justify-center bg-slate-900/70 backdrop-blur-xs p-3"
        onClick={onClose}
      >
        <div
          onClick={(e) => e.stopPropagation()}
          className="w-full max-w-sm bg-white rounded-2xl border border-slate-200 shadow-2xl overflow-hidden"
        >
          <div className="px-4 py-2.5 border-b border-slate-100 flex items-center justify-between">
            <span className="text-xs font-black text-slate-900">{title}</span>
            <button type="button" onClick={onClose} className="p-1 rounded-lg hover:bg-slate-100 text-slate-500">
              <X className="w-4 h-4" />
            </button>
          </div>
          <div className="p-3 space-y-2.5">
            <div className="relative aspect-[4/3] bg-slate-950 rounded-xl overflow-hidden flex items-center justify-center">
              <video ref={videoRef} autoPlay playsInline muted className={error ? "hidden" : "w-full h-full object-cover"} />
              {ready && facingMode === "user" && (
                <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center gap-2">
                  <div className="w-36 h-44 rounded-full border-2 border-dashed border-white/65" />
                  {autoCaptureMs && (
                    <span className="px-2.5 py-0.5 rounded-full bg-slate-900/75 text-white text-[10px] font-extrabold">
                      {busy ? "Matching face..." : scanTick === 0 ? "Auto-scanning live face..." : "Ready for next worker..."}
                    </span>
                  )}
                </div>
              )}
              {error && (
                <div className="px-4 text-center space-y-2.5">
                  <Camera className="w-8 h-8 text-amber-400 mx-auto opacity-80" />
                  <p className="text-xs font-bold text-amber-300">{error}</p>
                  <button
                    type="button"
                    onClick={() => { setError(""); setRetryTick((t) => t + 1); }}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-white/15 hover:bg-white/25 text-white text-[11px] font-extrabold"
                  >
                    <RefreshCw className="w-3 h-3" />
                    <span>Allow / Retry Camera</span>
                  </button>
                </div>
              )}
            </div>
            {(!autoCaptureMs || error) && (
              <div className="flex items-center gap-2">
                {error ? (
                  <label className="flex-1 inline-flex items-center justify-center gap-1.5 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-extrabold cursor-pointer">
                    <input type="file" accept="image/*" capture={facingMode} onChange={handleFile} className="sr-only" />
                    <Camera className="w-4 h-4" />
                    <span>Take Photo</span>
                  </label>
                ) : (
                  <button
                    type="button"
                    disabled={!ready}
                    onClick={handleCapture}
                    className="flex-1 inline-flex items-center justify-center gap-1.5 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 disabled:opacity-40 text-white text-xs font-extrabold"
                  >
                    <Camera className="w-4 h-4" />
                    <span>Capture Photo</span>
                  </button>
                )}
                <label className="inline-flex items-center gap-1 px-3 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-xs font-extrabold text-slate-700 cursor-pointer">
                  <input type="file" accept="image/*" onChange={handleFile} className="sr-only" />
                  <Upload className="w-3.5 h-3.5" />
                  <span>Upload</span>
                </label>
              </div>
            )}
          </div>
        </div>
      </div>
    </ModalPortal>
  );
}
