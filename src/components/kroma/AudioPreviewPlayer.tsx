"use client";

import React, { useEffect, useRef, useState } from "react";

// Ensures only one KROMA audio preview plays at a time across the entire page
let activeAudioEl: HTMLAudioElement | null = null;

interface AudioPreviewPlayerProps {
  src: string;
  title: string;
  compact?: boolean;
  variant?: "editorial" | "dark";
}

export function AudioPreviewPlayer({
  src,
  title,
  compact = false,
  variant = "editorial",
}: AudioPreviewPlayerProps) {
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const [playing, setPlaying] = useState(false);
  const [progress, setProgress] = useState(0);
  const [duration, setDuration] = useState(0);

  useEffect(() => {
    const el = audioRef.current;
    if (!el) return;
    const onTime = () => setProgress(el.currentTime);
    const onMeta = () => setDuration(el.duration || 0);
    const onEnd = () => { setPlaying(false); setProgress(0); };
    const onPause = () => setPlaying(false);
    el.addEventListener("timeupdate", onTime);
    el.addEventListener("loadedmetadata", onMeta);
    el.addEventListener("ended", onEnd);
    el.addEventListener("pause", onPause);
    return () => {
      el.removeEventListener("timeupdate", onTime);
      el.removeEventListener("loadedmetadata", onMeta);
      el.removeEventListener("ended", onEnd);
      el.removeEventListener("pause", onPause);
      if (activeAudioEl === el) activeAudioEl = null;
    };
  }, []);

  const toggle = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    const el = audioRef.current;
    if (!el) return;
    if (playing) {
      el.pause();
      setPlaying(false);
    } else {
      if (activeAudioEl && activeAudioEl !== el) activeAudioEl.pause();
      activeAudioEl = el;
      el.play().then(() => setPlaying(true)).catch(() => setPlaying(false));
    }
  };

  const pct = duration > 0 ? Math.min(100, (progress / duration) * 100) : 0;

  if (compact) {
    const compactBtnClass =
      variant === "dark"
        ? "inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-zinc-900/90 px-2.5 py-1 text-xs font-medium text-zinc-100 backdrop-blur hover:border-teal-400/50 hover:text-teal-300 transition"
        : "inline-flex items-center gap-1.5 border border-[#121110] bg-[#FAF7F0] px-2.5 py-1 font-mono text-[10px] font-semibold uppercase tracking-[0.12em] text-[#121110] transition hover:border-[#153EE8] hover:bg-[#153EE8] hover:text-[#FAF7F0]";
    return (
      <div className="inline-flex items-center">
        <audio ref={audioRef} src={src} preload="none" />
        <button
          type="button"
          onClick={toggle}
          aria-label={playing ? `Pause preview of ${title}` : `Play preview of ${title}`}
          className={compactBtnClass}
        >
          <span>{playing ? "❚❚" : "▶"}</span>
          <span>{playing ? "Playing" : "Preview"}</span>
        </button>
      </div>
    );
  }

  if (variant === "dark") {
    return (
      <div className="flex items-center gap-3 rounded-xl border border-white/10 bg-zinc-900/80 px-3.5 py-2.5">
        <audio ref={audioRef} src={src} preload="none" />
        <button
          type="button"
          onClick={toggle}
          aria-label={playing ? `Pause ${title}` : `Play ${title}`}
          className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-teal-500 font-bold text-zinc-950 transition hover:bg-teal-400"
        >
          {playing ? "❚❚" : "▶"}
        </button>
        <div className="min-w-0 flex-1">
          <div className="flex items-center justify-between text-xs text-zinc-300">
            <span className="truncate font-medium">Audio Preview — {title}</span>
            <span className="ml-2 shrink-0 tabular-nums text-zinc-400">
              {Math.floor(progress)}s / {duration ? `${Math.floor(duration)}s` : "--"}
            </span>
          </div>
          <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-zinc-800">
            <div className="h-full rounded-full bg-teal-400 transition-all duration-150" style={{ width: `${pct}%` }} />
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="flex items-center gap-3.5 border-[1.5px] border-[#121110] bg-[#FAF7F0] px-4 py-3">
      <audio ref={audioRef} src={src} preload="none" />
      <button
        type="button"
        onClick={toggle}
        aria-label={playing ? `Pause ${title}` : `Play ${title}`}
        className="flex h-9 w-9 shrink-0 items-center justify-center border border-[#121110] bg-[#153EE8] text-xs font-bold text-[#FAF7F0] transition hover:bg-[#121110]"
      >
        {playing ? "❚❚" : "▶"}
      </button>
      <div className="min-w-0 flex-1">
        <div className="flex items-center justify-between font-mono text-[10px] uppercase tracking-[0.14em] text-[#121110]">
          <span className="truncate font-semibold">Audio Preview · {title}</span>
          <span className="ml-2 shrink-0 tabular-index text-[#6F6A60]">
            {Math.floor(progress)}s / {duration ? `${Math.floor(duration)}s` : "--"}
          </span>
        </div>
        <div className="mt-2 h-1.5 w-full overflow-hidden bg-[#E7DFD0]">
          <div className="h-full bg-[#153EE8] transition-all duration-150" style={{ width: `${pct}%` }} />
        </div>
      </div>
    </div>
  );
}
