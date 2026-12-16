// [TL-DATACABLE-F-CM: Mould Photo Preview & Upload Modal]
"use client";

import { useState } from "react";
import { Camera, Trash2, Upload, X } from "lucide-react";
import ModalPortal from "@/components/ModalPortal";
import { SavedReadyCablePreset } from "./dataCableMath";
import { compressMouldPhoto } from "./dataCableStores";

export default function MouldPhotoModal({
  item,
  onSave,
  onClose,
}: {
  item: SavedReadyCablePreset;
  onSave: (mouldImage?: string, mouldNote?: string) => void;
  onClose: () => void;
}) {
  const [imageData, setImageData] = useState<string>(item.mouldImage || "");
  const [note, setNote] = useState<string>(item.mouldNote || "");
  const [isCompressing, setIsCompressing] = useState(false);

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    setIsCompressing(true);
    try {
      const compressed = await compressMouldPhoto(file);
      setImageData(compressed);
    } catch {
      // Ignore invalid image files
    } finally {
      setIsCompressing(false);
    }
  };

  return (
    <ModalPortal>
      <div
        className="fixed inset-0 z-[130] flex items-center justify-center bg-slate-900/60 backdrop-blur-xs p-3 sm:p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-sm bg-white rounded-2xl border border-slate-200 shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-4 py-3 border-b border-slate-100 flex items-center justify-between gap-2 bg-slate-50/70">
          <div className="min-w-0">
            <div className="text-xs font-black text-slate-900 uppercase tracking-wide flex items-center gap-1.5">
              <Camera className="w-3.5 h-3.5 text-blue-600 shrink-0" />
              Mould / Die Reference
            </div>
            <div className="text-[11px] font-bold text-slate-500 truncate">{item.cableTitle}</div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100"
            aria-label="Close Mould Photo"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-4 space-y-3">
          {imageData ? (
            <div className="relative rounded-xl overflow-hidden border border-slate-200 bg-slate-50">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={imageData}
                alt={`Mould for ${item.cableTitle}`}
                className="w-full max-h-64 object-contain bg-white"
              />
              <button
                type="button"
                onClick={() => setImageData("")}
                className="absolute top-2 right-2 p-1.5 rounded-lg bg-white/90 hover:bg-red-50 text-red-600 border border-slate-200 shadow-xs"
                title="Remove photo"
                aria-label="Remove photo"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            </div>
          ) : (
            <label className="flex flex-col items-center justify-center gap-2 py-8 px-4 rounded-xl border-2 border-dashed border-slate-200 bg-slate-50/70 hover:bg-blue-50/40 hover:border-blue-300 cursor-pointer transition-colors">
              <div className="p-2.5 rounded-full bg-blue-100 text-blue-600">
                <Upload className="w-5 h-5" />
              </div>
              <span className="text-xs font-extrabold text-slate-700 text-center">
                {isCompressing ? "Compressing..." : "Tap to Upload or Take Mould Photo"}
              </span>
              <span className="text-[10px] font-medium text-slate-400">
                Auto-compressed for fast loading
              </span>
              <input
                type="file"
                accept="image/*"
                onChange={handleFileChange}
                className="hidden"
              />
            </label>
          )}

          {imageData && (
            <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-xs font-bold text-slate-700 cursor-pointer">
              <Camera className="w-3.5 h-3.5" />
              <span>{isCompressing ? "Compressing..." : "Change Photo"}</span>
              <input
                type="file"
                accept="image/*"
                onChange={handleFileChange}
                className="hidden"
              />
            </label>
          )}

          <div>
            <label className="block text-[10px] font-bold text-slate-500 mb-1">
              Mould / Die No. (Optional)
            </label>
            <input
              type="text"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="e.g. Die #4 • 3.0A Vooc Mould"
              className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs font-bold text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-500/25"
            />
          </div>

          <div className="flex items-center justify-end gap-2 pt-1">
            <button
              type="button"
              onClick={onClose}
              className="px-3 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-xs font-bold text-slate-700"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={() => onSave(imageData || undefined, note.trim() || undefined)}
              disabled={isCompressing}
              className="px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-xs font-extrabold text-white"
            >
              Save Mould Info
            </button>
          </div>
        </div>
      </div>
    </div>
    </ModalPortal>
  );
}
