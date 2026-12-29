// [TL-SUP-F-LIB: Supervisor Hourly Audio, Image & Target Tone Helpers]
export function getTargetTone(pct: number | null) {
  if (pct === null) return { badge: "bg-blue-50 border-blue-200 text-blue-900", text: "text-emerald-700", bar: "bg-emerald-500" };
  if (pct >= 90) return { badge: "bg-emerald-50 border-emerald-200 text-emerald-900", text: "text-emerald-700", bar: "bg-emerald-500" };
  if (pct >= 70) return { badge: "bg-amber-50 border-amber-200 text-amber-900", text: "text-amber-700", bar: "bg-amber-500" };
  return { badge: "bg-red-50 border-red-200 text-red-900", text: "text-red-600", bar: "bg-red-500" };
}

export function playAlarmChime() {
  try {
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    [880, 1175].forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "sine";
      osc.frequency.value = freq;
      gain.gain.setValueAtTime(0.18, ctx.currentTime + idx * 0.18);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + idx * 0.18 + 0.35);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(ctx.currentTime + idx * 0.18);
      osc.stop(ctx.currentTime + idx * 0.18 + 0.36);
    });
  } catch {
    // Ignore audio context restriction before user gesture
  }
}

export async function compressDisplayPhoto(file: File): Promise<string> {
  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = reject;
      el.src = url;
    });
    const maxDim = 720;
    const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(img.width * scale);
    canvas.height = Math.round(img.height * scale);
    canvas.getContext("2d")?.drawImage(img, 0, 0, canvas.width, canvas.height);
    return canvas.toDataURL("image/jpeg", 0.72);
  } finally {
    URL.revokeObjectURL(url);
  }
}
