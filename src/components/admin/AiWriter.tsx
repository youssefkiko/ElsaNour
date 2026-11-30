"use client";

import { useRef, useState, useTransition } from "react";
import { describeProductFromPhoto, type ProductDraft } from "@/app/admin/products/ai";
import { useAdminText } from "./AdminLang";

/** Puts a value in a form field (only an empty one when `onlyEmpty`). */
function setField(form: HTMLFormElement, name: string, value: string, onlyEmpty = false) {
  const el = form.elements.namedItem(name);
  if (!(el instanceof HTMLInputElement || el instanceof HTMLTextAreaElement || el instanceof HTMLSelectElement)) return;
  if (onlyEmpty && el.value.trim()) return;
  el.value = value;
}

/** Fills the product form from Claude's draft; the owner checks it before saving. */
function fillForm(form: HTMLFormElement, d: ProductDraft, isNew: boolean) {
  // Names the owner already typed are kept; descriptions are what the button is for.
  setField(form, "name_ar", d.name_ar, true);
  setField(form, "name_fr", d.name_fr, true);
  setField(form, "name_en", d.name_en, true);
  setField(form, "description_ar", d.description_ar);
  setField(form, "description_fr", d.description_fr);
  setField(form, "description_en", d.description_en);
  if (isNew) setField(form, "category", d.category);
  const boxes = Array.from(form.querySelectorAll<HTMLInputElement>('input[name="includes"]'));
  if (!boxes.some((b) => b.checked)) boxes.forEach((b) => (b.checked = d.includes.includes(b.value as never)));
  // Show the French / English description that was just written.
  form.querySelectorAll("details").forEach((el) => {
    if (el.querySelector('[name="description_fr"]')) el.open = true;
  });
}

/** "✨ Write from the photo": AI writes names and descriptions in 3 languages from the main photo. */
export function AiWriter({ photo, isNew }: { photo?: string; isNew: boolean }) {
  const { t } = useAdminText();
  const box = useRef<HTMLDivElement>(null);
  const [pending, start] = useTransition();
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);

  const write = () =>
    start(async () => {
      setMessage(null);
      if (!photo) return setMessage({ ok: false, text: t.ai.needPhoto });
      const res = await describeProductFromPhoto(photo);
      const form = box.current?.closest("form");
      if ("error" in res || !form) return setMessage({ ok: false, text: "error" in res ? res.error : t.ai.failed });
      fillForm(form, res.draft, isNew);
      setMessage({ ok: true, text: t.ai.done });
    });

  return (
    <div ref={box} className="flex flex-col gap-1.5 border border-gold-400/30 bg-gold-300/5 p-3">
      <button
        type="button"
        onClick={write}
        disabled={pending}
        className="min-h-11 border border-gold-300/60 px-3 text-sm font-semibold text-gold-200 hover:bg-gold-300/10 disabled:opacity-60"
      >
        {pending ? t.ai.working : t.ai.button}
      </button>
      <p className="text-xs leading-5 text-muted">{t.ai.hint}</p>
      {message && (
        <p role={message.ok ? "status" : "alert"} className={`text-sm ${message.ok ? "text-emerald-300" : "text-danger"}`}>
          {message.text}
        </p>
      )}
    </div>
  );
}
