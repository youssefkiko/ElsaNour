"use client";

import { useRef, useState } from "react";
import { createVideoUpload } from "@/app/admin/products/actions";

const W = 720;
const H = 900; // 4:5, like the product photos
const MAX_SECONDS = 20;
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
    canvas.width = W;
    canvas.height = H;
    canvas.getContext("2d")?.drawImage(v, 0, 0, W, H);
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
  if (!(await mb.canEncodeVideo("avc", { width: W, height: H }))) return undefined;
  const input = new mb.Input({ source: new mb.BlobSource(file), formats: mb.ALL_FORMATS });
  try {
    const track = await input.getPrimaryVideoTrack();
    if (!track) throw new Error("no video");
    const vw = track.displayWidth;
    const vh = track.displayHeight;
    const cw = Math.floor(Math.min(vw, (vh * 4) / 5) / 2) * 2;
    const ch = Math.floor(Math.min(vh, (vw * 5) / 4) / 2) * 2;
    const output = new mb.Output({ format: new mb.Mp4OutputFormat({ fastStart: "in-memory" }), target: new mb.BufferTarget() });
    const conversion = await mb.Conversion.init({
      input,
      output,
      video: {
        crop: { left: Math.round((vw - cw) / 2), top: Math.round((vh - ch) / 2), width: cw, height: ch },
        width: W,
        height: H,
        fit: "fill",
        frameRate: 30,
        codec: "avc",
        quality: mb.QUALITY_HIGH, // jewelry sparkle needs detail; still about 1-2 MB
        allowTransformationMetadata: false,
        forceTranscode: true,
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
 * MP4 (H.264, 720×900, no sound, max 20 s) that plays on every phone, plus a JPG cover.
 * Fast way first; if the browser can't, the slow way below.
 */
export async function shrinkVideo(
  file: Blob,
  onProgress: (ratio: number) => void,
  preview?: HTMLElement | null,
): Promise<{ video: Blob; poster: Blob }> {
  try {
    const video = await fastShrink(file, onProgress);
    if (video && video.size > 1000) return { video, poster: await firstFrame(video) };
  } catch (e) {
    console.warn("fast video shrink failed, using the slow way", e);
  }
  return recordVideo(file, onProgress, preview);
}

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
  canvas.width = W;
  canvas.height = H;
  canvas.className = "aspect-[4/5] w-40 bg-noir-800";
  preview?.replaceChildren(canvas);
  const ctx = canvas.getContext("2d");

  try {
    if (!ctx) throw new Error("canvas");
    await new Promise<void>((resolve, reject) => {
      v.onloadeddata = () => resolve();
      v.onerror = () => reject(new Error("decode"));
    });
    const vw = v.videoWidth;
    const vh = v.videoHeight;
    const sw = Math.min(vw, (vh * 4) / 5);
    const sh = Math.min(vh, (vw * 5) / 4);
    const draw = () => ctx.drawImage(v, (vw - sw) / 2, (vh - sh) / 2, sw, sh, 0, 0, W, H);
    const end = Math.min(v.duration || MAX_SECONDS, MAX_SECONDS);

    // Cover photo = the first frame.
    draw();
    const poster = await new Promise<Blob | null>((r) => canvas.toBlob(r, "image/jpeg", 0.85));
    if (!poster) throw new Error("poster");

    const recorder = new MediaRecorder(canvas.captureStream(30), { mimeType, videoBitsPerSecond: 2_500_000 });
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

type Props = { video: string; onChange: (video: string) => void };

/** Product video in the admin: add one from the phone (shrunk here, then uploaded), watch it, remove it. */
export function VideoManager({ video, onChange }: Props) {
  const input = useRef<HTMLInputElement>(null);
  const previewBox = useRef<HTMLDivElement>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const add = async (file: File | undefined) => {
    if (!file) return;
    setError(null);
    if (typeof VideoEncoder === "undefined" && !mp4Type()) {
      setError("هاد المتصفح ما كيقدرش يحضّر الفيديو. حدّث Chrome أو Safari وعاود.");
      return;
    }
    try {
      setBusy("جارٍ تحضير الفيديو… 0%");
      const { video: mp4, poster } = await shrinkVideo(
        file,
        (r) => setBusy(`جارٍ تحضير الفيديو… ${Math.round(r * 100)}%`),
        previewBox.current,
      );
      setBusy("جارٍ رفع الفيديو…");
      const link = await createVideoUpload();
      if ("error" in link) throw new Error(link.error);
      const put = (signedUrl: string, blob: Blob) => {
        const body = new FormData();
        body.append("cacheControl", "31536000");
        body.append("", blob);
        return fetch(signedUrl, { method: "PUT", body, headers: { "x-upsert": "false" } });
      };
      const [a, b] = await Promise.all([put(link.videoUrl, mp4), put(link.posterUrl, poster)]);
      if (!a.ok || !b.ok) throw new Error(`upload ${a.status} ${b.status}`);
      onChange(link.publicUrl);
    } catch (e) {
      console.error(e);
      setError(
        e instanceof Error && e.message.includes("تعذر")
          ? e.message
          : "تعذر تحضير هاد الفيديو. جرب فيديو آخر، ولا صيفطو لـ Claude.",
      );
    } finally {
      setBusy(null);
      previewBox.current?.replaceChildren();
      if (input.current) input.current.value = "";
    }
  };

  return (
    <div className="flex flex-col gap-2">
      {video && !busy ? (
        <>
          <video src={video} controls muted playsInline preload="metadata" className="aspect-[4/5] w-40 bg-noir-800 object-cover" />
          <button type="button" onClick={() => onChange("")} className="min-h-10 self-start border border-danger/50 px-4 text-sm text-danger">
            ✕ حذف الفيديو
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
            {busy ?? "+ إضافة فيديو من الهاتف"}
          </label>
        </>
      )}
      <p className="text-xs text-muted">
        فيديو قصير (حتى 20 ثانية كيتاخد). كيتصغّر هنا قبل الرفع (غالبًا شي ثواني): خلي الصفحة مفتوحة حتى يسالي، ومن بعد ضغط «حفظ». الفيديو
        كيبان في صفحة المنتج بعد الصورة الأولى، بلا صوت.
      </p>
      {error && (
        <p role="alert" className="text-sm text-danger">
          {error}
        </p>
      )}
    </div>
  );
}
