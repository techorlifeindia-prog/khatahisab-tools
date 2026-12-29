// [TL-SUP-F-CM: Supervisor Camera QR Scanner Modal]
"use client";

import { useEffect, useRef, useState } from "react";
import { X } from "lucide-react";
import ModalPortal from "@/components/ModalPortal";
import type { FactoryMachine, FactoryMould, FactoryWorker } from "@/app/api/supervisor-hourly/route";

interface BarcodeDetectorLike {
  detect: (source: HTMLVideoElement) => Promise<Array<{ rawValue?: string }>>;
}

interface Props {
  open: boolean;
  machines: FactoryMachine[];
  workers: FactoryWorker[];
  moulds: FactoryMould[];
  onScan: (raw: string) => boolean;
  onClose: () => void;
}

export default function QrScannerModal({ open, machines, workers, moulds, onScan, onClose }: Props) {
  const [scanMsg, setScanMsg] = useState("");
  const videoRef = useRef<HTMLVideoElement | null>(null);

  useEffect(() => {
    if (!open) return;
    let stream: MediaStream | null = null;
    let raf = 0;
    let stopped = false;

    const startScanner = async () => {
      const Detector = (window as unknown as { BarcodeDetector?: new (opts: { formats: string[] }) => BarcodeDetectorLike }).BarcodeDetector;
      if (!Detector || !navigator.mediaDevices?.getUserMedia) {
        setScanMsg("Camera QR auto-scan not supported — tap Machine/Worker below.");
        return;
      }
      try {
        stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "environment" } });
        if (stopped || !videoRef.current) return;
        videoRef.current.srcObject = stream;
        await videoRef.current.play();
        const detector = new Detector({ formats: ["qr_code"] });
        setScanMsg("Point camera at Machine, Worker or Mould QR...");
        const tick = async () => {
          if (stopped || !videoRef.current) return;
          try {
            const codes = await detector.detect(videoRef.current);
            for (const c of codes) {
              if (c.rawValue && onScan(c.rawValue)) return;
            }
          } catch {
            // Frame not ready
          }
          raf = window.requestAnimationFrame(tick);
        };
        raf = window.requestAnimationFrame(tick);
      } catch {
        setScanMsg("Camera permission denied — tap Machine/Worker below.");
      }
    };
    startScanner();

    return () => {
      stopped = true;
      if (raf) window.cancelAnimationFrame(raf);
      stream?.getTracks().forEach((t) => t.stop());
    };
  }, [open, onScan]);

  if (!open) return null;

  return (
    <ModalPortal>
      <div className="fixed inset-0 z-[130] flex items-center justify-center bg-slate-900/65 p-3" onClick={onClose}>
        <div onClick={(e) => e.stopPropagation()} className="w-full max-w-sm bg-white rounded-2xl p-4 space-y-3 shadow-2xl">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-black text-slate-900">Scan Machine / Worker / Mould QR</h3>
            <button type="button" onClick={onClose} className="p-1 rounded-lg hover:bg-slate-100"><X className="w-4 h-4" /></button>
          </div>
          <video ref={videoRef} playsInline muted className="w-full h-48 bg-slate-900 rounded-xl object-cover" />
          <p className="text-[11px] font-bold text-slate-600 text-center">{scanMsg}</p>
          <div className="flex flex-wrap gap-1.5 pt-1">
            {machines.map((m) => (
              <button key={m.id} type="button" onClick={() => onScan(`KH-M:${m.id}`)} className="px-2.5 py-1 rounded-lg bg-slate-100 text-[11px] font-extrabold text-slate-800">
                {m.name}
              </button>
            ))}
            {workers.map((w) => (
              <button key={w.id} type="button" onClick={() => onScan(`KH-W:${w.id}`)} className="px-2.5 py-1 rounded-lg bg-blue-50 text-[11px] font-extrabold text-blue-700">
                {w.name}
              </button>
            ))}
            {moulds.map((d) => (
              <button key={d.id} type="button" onClick={() => onScan(`KH-D:${d.id}`)} className="px-2.5 py-1 rounded-lg bg-amber-50 text-[11px] font-extrabold text-amber-800">
                {d.name}
              </button>
            ))}
          </div>
        </div>
      </div>
    </ModalPortal>
  );
}
