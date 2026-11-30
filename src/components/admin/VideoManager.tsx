"use client";

import { useRef, useState } from "react";
import { createVideoUpload } from "@/app/admin/products/actions";
import { fill } from "@/lib/site";
import { useAdminText } from "./AdminLang";

// The whole video is kept, never cropped (owner request): only made smaller.
// Lighter = faster on the phone (owner found it slow): 864 px, 24 images/s, 15 s max.
const MAX_SIDE = 864;
const MAX_SECONDS = 15;
const FPS = 24;
/** A small MP4 is already fine for every phone: sent as it is, no waiting. */
const SMALL_MP4_BYTES = 8 * 1024 * 1024;
/** Output size: the video's own shape, longest side at most 960 px, even numbers (H.264 needs them). */
function outputSize(vw: number, vh: number) {
  const scale = Math.min(1, MAX_SIDE / Math.max(vw, vh));
  const even = (n: number) => Math.max(2, Math.round((n * scale) / 2) * 2);
  return { width: even(vw), height: even(vh) };
}

const MP4_TYPES = ["video/mp4;codecs=avc1.640028", "video/mp4;codecs=avc1", "video/mp4"];

/** Best MP4 format this browser can record, or undefined. */
export function mp4Type(): string | undefined {
  if (typeof MediaRecorder === "undefined") return undefined;
  return MP4_TYPES.find((t) => MediaRecorder.isTypeSupported(t));
}

/** JPG cover = the first frame of the finished MP4. */
async function firstFrame(video: Blob): Promise<Blob> {
  const url = URL.createObjectURL(video);
  const v = document.createElement("video");
  v.muted = true;
  v.playsInline = true;
  v.preload = "auto";
  v.src = url;
  try {
    await new Promise<void>((resolve, reject) => {
      v.onloadeddata = () => resolve();
      v.onerror = () => reject(new Error("poster"));
    });
    v.currentTime = 0.05;
    await new Promise<void>((r) => (v.onseeked = () => r()));
    const canvas = document.createElement("canvas");
    canvas.width = v.videoWidth;
    canvas.height = v.videoHeight;
    canvas.getContext("2d")?.drawImage(v, 0, 0, canvas.width, canvas.height);
    const poster = await new Promise<Blob | null>((r) => canvas.toBlob(r, "image/jpeg", 0.85));
    if (!poster) throw new Error("poster");
    return poster;
  } finally {
    URL.revokeObjectURL(url);
  }
}

/**
 * Fast way (a few seconds): the phone's own video chips decode and re-encode the video
 * (WebCodecs, through the Mediabunny library), much faster than playing it.
 * Returns undefined when this browser cannot do it.
 */
async function fastShrink(file: Blob, onProgress: (ratio: number) => void): Promise<Blob | undefined> {
  if (typeof VideoEncoder === "undefined") return undefined;
  const mb = await import("mediabunny");
  const input = new mb.Input({ source: new mb.BlobSource(file), formats: mb.ALL_FORMATS });
  try {
    const track = await input.getPrimaryVideoTrack();
    if (!track) throw new Error("no video");
    const vw = track.displayWidth;
    const vh = track.displayHeight;
    const size = outputSize(vw, vh);
    if (!(await mb.canEncodeVideo("avc", size))) return undefined;
    const output = new mb.Output({ format: new mb.Mp4OutputFormat({ fastStart: "in-memory" }), target: new mb.BufferTarget() });
    const conversion = await mb.Conversion.init({
      input,
      output,
      video: {
        width: size.width,
        height: size.height,
        fit: "contain",
        frameRate: FPS,
        codec: "avc",
        quality: mb.QUALITY_HIGH, // jewelry sparkle needs detail; still about 1-2 MB
        allowTransformationMetadata: false,
        forceTranscode: true,
        hardwareAcceleration: "prefer-hardware",
      },
      audio: { discard: true },
      trim: { start: 0, end: Math.min(await input.computeDuration(), MAX_SECONDS) },
      showWarnings: false,
    });
    if (!conversion.isValid) return undefined;
    conversion.onProgress = (p) => onProgress(p);
    await conversion.execute();
    const buffer = output.target.buffer;
    return buffer ? new Blob([buffer], { type: "video/mp4" }) : undefined;
  } finally {
    input.dispose();
  }
}

/**
 * Turns a phone video (any format the phone can play, e.g. iPhone HEVC .mov) into a small
 * MP4 (H.264, same shape, longest side 864 px, 24 images/s, no sound, max 15 s) that plays on every phone, plus a JPG cover.
 * Fast way first; if the browser can't, the slow way below.
 */
export async function shrinkVideo(
  file: Blob,
  onProgress: (ratio: number) => void,
  preview?: HTMLElement | null,
): Promise<{ video: Blob; poster: Blob }> {
  try {
    const video = await watchdog((tick) => fastShrink(file, tick), onProgress, 20_000);
    if (video && video.size > 1000) return { video, poster: await withTimeout(firstFrame(video), 10_000) };
  } catch (e) {
    console.warn("fast video shrink failed, using the slow way", e);
  }
  return watchdog((tick) => recordVideo(file, tick, preview), onProgress, 15_000);
}

/**
 * Runs a video job and gives up when it stops moving for `stallMs` (some phones hang silently
 * instead of failing), so the next way can be tried and the page never stays stuck.
 */
function watchdog<T>(
  run: (tick: (ratio: number) => void) => Promise<T>,
  onProgress: (ratio: number) => void,
  stallMs: number,
): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    let last = Date.now();
    const timer = window.setInterval(() => {
      if (Date.now() - last > stallMs) {
        window.clearInterval(timer);
        reject(new Error("stalled"));
      }
    }, 1000);
    run((ratio) => {
      last = Date.now();
      onProgress(ratio);
    }).then(
      (value) => {
        window.clearInterval(timer);
        resolve(value);
      },
      (error) => {
        window.clearInterval(timer);
        reject(error);
      },
    );
  });
}

const withTimeout = <T,>(p: Promise<T>, ms: number) =>
  Promise.race([p, new Promise<never>((_, reject) => window.setTimeout(() => reject(new Error("timeout")), ms))]);

/** Video formats the shop accepts as they are, when the phone can't shrink them. */
const ORIGINAL_TYPES: Record<string, "mp4" | "mov" | "webm"> = {
  "video/mp4": "mp4",
  "video/quicktime": "mov",
  "video/webm": "webm",
};
const MAX_ORIGINAL_BYTES = 50 * 1024 * 1024;

/**
 * Slow way (real time): the video is played silently and redrawn into a recorded canvas.
 */
async function recordVideo(
  file: Blob,
  onProgress: (ratio: number) => void,
  preview?: HTMLElement | null,
): Promise<{ video: Blob; poster: Blob }> {
  const mimeType = mp4Type();
  if (!mimeType) throw new Error("mp4");

  const url = URL.createObjectURL(file);
  const v = document.createElement("video");
  v.muted = true;
  v.playsInline = true;
  v.preload = "auto";
  v.src = url;
  // Some phones only decode a video that is on the page: keep it there, invisible.
  v.style.cssText = "position:fixed;width:2px;height:2px;opacity:0;pointer-events:none";
  document.body.append(v);

  const canvas = document.createElement("canvas");
  canvas.className = "w-40 bg-noir-800";
  preview?.replaceChildren(canvas);
  const ctx = canvas.getContext("2d");

  try {
    if (!ctx) throw new Error("canvas");
    await new Promise<void>((resolve, reject) => {
      v.onloadeddata = () => resolve();
      v.onerror = () => reject(new Error("decode"));
    });
    const { width, height } = outputSize(v.videoWidth, v.videoHeight);
    canvas.width = width;
    canvas.height = height;
    const draw = () => ctx.drawImage(v, 0, 0, width, height);
    const end = Math.min(v.duration || MAX_SECONDS, MAX_SECONDS);

    // Cover photo = the first frame.
    draw();
    const poster = await new Promise<Blob | null>((r) => canvas.toBlob(r, "image/jpeg", 0.85));
    if (!poster) throw new Error("poster");

    const recorder = new MediaRecorder(canvas.captureStream(FPS), { mimeType, videoBitsPerSecond: 2_000_000 });
    const chunks: Blob[] = [];
    recorder.ondataavailable = (e) => {
      if (e.data.size) chunks.push(e.data);
    };
    const stopped = new Promise<void>((r) => (recorder.onstop = () => r()));

    recorder.start(500);
    await v.play();
    await new Promise<void>((resolve) => {
      const tick = () => {
        draw();
        onProgress(Math.min(1, v.currentTime / end));
        if (v.ended || v.currentTime >= end) return resolve();
        requestAnimationFrame(tick);
      };
      tick();
    });
    v.pause();
    recorder.stop();
    await stopped;
    const video = new Blob(chunks, { type: "video/mp4" });
    if (video.size < 1000) throw new Error("empty");
    return { video, poster };
  } finally {
    v.remove();
    URL.revokeObjectURL(url);
  }
}

type Props = {
  video: string;
  onChange: (video: string) => void;
  /** Tells the form a video is being prepared (Save waits for it). */
  onBusyChange?: (busy: boolean) => void;
};

/** Product video in the admin: add one from the phone (shrunk here, then uploaded), watch it, remove it. */
export function VideoManager({ video, onChange, onBusyChange }: Props) {
  const { t } = useAdminText();
  const input = useRef<HTMLInputElement>(null);
  const previewBox = useRef<HTMLDivElement>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const put = (signedUrl: string, blob: Blob) => {
    const body = new FormData();
    body.append("cacheControl", "31536000");
    body.append("", blob);
    return fetch(signedUrl, { method: "PUT", body, headers: { "x-upsert": "false" } });
  };

  /** Sends a video (and its cover when there is one) and puts it on the product. */
  const send = async (blob: Blob, ext: "mp4" | "mov" | "webm", poster: Blob | null) => {
    setBusy(t.video.uploading);
    const link = await createVideoUpload(ext);
    if ("error" in link) throw Object.assign(new Error(link.error), { fromServer: true });
    const [a, b] = await Promise.all([
      put(link.videoUrl, blob),
      poster ? put(link.posterUrl, poster) : Promise.resolve(new Response(null, { status: 200 })),
    ]);
    if (!a.ok || !b.ok) throw new Error(`upload ${a.status} ${b.status}`);
    onChange(link.publicUrl);
  };

  const add = async (file: File | undefined) => {
    if (!file) return;
    setError(null);
    onBusyChange?.(true);
    setBusy(fill(t.video.preparing, { p: 0 }));
    try {
      try {
        // 0. Already a small MP4: nothing to prepare.
        if (file.type === "video/mp4" && file.size <= SMALL_MP4_BYTES) {
          const poster = await withTimeout(firstFrame(file), 8_000).catch(() => null);
          await send(file, "mp4", poster);
          return;
        }
        // 1. Shrink it here (fast way, then slow way).
        const { video: mp4, poster } = await shrinkVideo(
          file,
          (r) => setBusy(fill(t.video.preparing, { p: Math.round(r * 100) })),
          previewBox.current,
        );
        await send(mp4, "mp4", poster);
      } catch (e) {
        if (e instanceof Error && "fromServer" in e) throw e;
        // 2. This phone can't shrink it: send the video as it is (if not too big).
        console.warn("video shrink failed, sending the original", e);
        const ext = ORIGINAL_TYPES[file.type] ?? (/\.mov$/i.test(file.name) ? "mov" : /\.mp4$/i.test(file.name) ? "mp4" : undefined);
        if (!ext || file.size > MAX_ORIGINAL_BYTES) throw new Error("original not usable");
        const poster = await withTimeout(firstFrame(file), 8_000).catch(() => null);
        await send(file, ext, poster);
      }
    } catch (e) {
      console.error(e);
      setError(e instanceof Error && "fromServer" in e ? e.message : t.video.failed);
    } finally {
      setBusy(null);
      onBusyChange?.(false);
      previewBox.current?.replaceChildren();
      if (input.current) input.current.value = "";
    }
  };

  return (
    <div className="flex flex-col gap-2">
      {video && !busy ? (
        <>
          <video src={video} controls muted playsInline preload="metadata" className="aspect-[4/5] w-40 bg-noir-800 object-contain" />
          <button type="button" onClick={() => onChange("")} className="min-h-10 self-start border border-danger/50 px-4 text-sm text-danger">
            {t.video.remove}
          </button>
        </>
      ) : null}
      <div ref={previewBox} />

      {!video && (
        <>
          <input
            ref={input}
            type="file"
            accept="video/*"
            className="sr-only"
            id="video-input"
            onChange={(e) => add(e.target.files?.[0])}
            disabled={!!busy}
          />
          <label
            htmlFor="video-input"
            className={`flex min-h-12 cursor-pointer items-center justify-center gap-2 border border-dashed border-gold-400/50 text-sm font-semibold text-gold-200 ${
              busy ? "pointer-events-none opacity-60" : "hover:bg-gold-300/5"
            }`}
          >
            {busy ?? t.video.add}
          </label>
        </>
      )}
      <p className="text-xs text-muted">
        {t.video.hint}
      </p>
      {error && (
        <p role="alert" className="text-sm text-danger">
          {error}
        </p>
      )}
    </div>
  );
}
