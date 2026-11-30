"use client";

import Link from "next/link";
import { startTransition, useActionState, useState, type ReactNode } from "react";
import type { ProductFormState } from "@/app/admin/products/actions";
import { ITEM_KEYS } from "@/data/products";
import { siteNames } from "@/i18n/adminSiteNames";
import { categories } from "@/lib/categories";
import { AlertIcon } from "../icons";
import { ColorsEditor, type ColorDraft } from "./ColorsEditor";
import { PhotoManager } from "./PhotoManager";
import { AiWriter } from "./AiWriter";
import { useAdminText } from "./AdminLang";
import { VideoManager } from "./VideoManager";

export type ProductFormValues = {
  name_ar: string;
  name_fr: string;
  name_en: string;
  category: string;
  price: string;
  compare_at: string;
  description_ar: string;
  description_fr: string;
  description_en: string;
  includes: string[];
  images: string[];
  /** Product video address, "" = none. */
  video: string;
  colors: ColorDraft[];
  in_stock: boolean;
  is_active: boolean;
};

type Props = {
  action: (prev: ProductFormState, formData: FormData) => Promise<ProductFormState>;
  initial: ProductFormValues;
  isNew: boolean;
  maxPhotos: number;
  /** Address of the product on the site (edit only). */
  publicUrl?: string;
};

const input =
  "block w-full border border-ivory/15 bg-noir-800 px-3 text-base text-ivory outline-none transition-colors placeholder:text-muted/60 focus:border-gold-300";

/** Add / edit a product. Made for the phone: one column, big fields and switches. */
export function ProductForm({ action, initial, isNew, maxPhotos, publicUrl }: Props) {
  const [state, formAction, pending] = useActionState(action, {});
  const { lang, t } = useAdminText();
  const names = siteNames(lang);
  const [images, setImages] = useState(initial.images);
  const [colors, setColors] = useState(initial.colors);
  const [video, setVideo] = useState(initial.video);
  const [videoBusy, setVideoBusy] = useState(false);
  const err = (k: string) => state.fields?.[k];

  return (
    <form
      noValidate
      onSubmit={(e) => {
        // Submitted by hand (not <form action>) so the typed values stay if there is an error.
        e.preventDefault();
        const data = new FormData(e.currentTarget);
        startTransition(() => formAction(data));
      }}
      className="flex flex-col gap-5"
    >
      <input type="hidden" name="images" value={JSON.stringify(images)} />
      <input type="hidden" name="colors" value={JSON.stringify(colors)} />
      <input type="hidden" name="video" value={video} />

      <p className="border border-gold-400/25 bg-gold-300/5 px-3 py-2 text-xs leading-5 text-muted">{t.form.draftHint}</p>

      <Box title={t.form.photos}>
        <PhotoManager photos={images} onChange={setImages} max={maxPhotos} />
        <Err text={err("images")} />
      </Box>

      <Box title={t.form.video}>
        <VideoManager video={video} onChange={setVideo} onBusyChange={setVideoBusy} />
      </Box>

      <Box title={t.form.colors}>
        <ColorsEditor colors={colors} onChange={setColors} maxPhotos={maxPhotos} error={err("colors")} />
      </Box>

      <Box title={t.form.nameAndCollection}>
        <AiWriter photo={images[0] ?? colors.find((c) => c.images[0])?.images[0]} isNew={isNew} />
        <Field label={t.form.nameAr} required error={err("name_ar")}>
          <input name="name_ar" defaultValue={initial.name_ar} maxLength={80} className={`${input} h-12`} />
        </Field>
        <Field label={t.form.collection} error={err("category")}>
          <select name="category" defaultValue={initial.category} className={`${input} h-12`}>
            {categories.map((c) => (
              <option key={c} value={c}>
                {names.collections[c]}
              </option>
            ))}
          </select>
        </Field>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label={t.form.nameFr} error={err("name_fr")}>
            <input name="name_fr" dir="ltr" defaultValue={initial.name_fr} maxLength={80} className={`${input} h-12`} />
          </Field>
          <Field label={t.form.nameEn} error={err("name_en")}>
            <input name="name_en" dir="ltr" defaultValue={initial.name_en} maxLength={80} className={`${input} h-12`} />
          </Field>
        </div>
        <p className="text-xs leading-5 text-muted">
          {t.form.namesHint}
          {isNew && t.form.slugHint}
        </p>
      </Box>

      <Box title={t.form.priceBox}>
        <div className="grid grid-cols-2 gap-4">
          <Field label={t.form.price} required error={err("price")}>
            <input name="price" inputMode="decimal" dir="ltr" defaultValue={initial.price} className={`${input} h-12`} />
          </Field>
          <Field label={t.form.oldPrice} error={err("compare_at")}>
            <input name="compare_at" inputMode="decimal" dir="ltr" defaultValue={initial.compare_at} className={`${input} h-12`} />
          </Field>
        </div>
        <p className="text-xs leading-5 text-muted">{t.form.oldPriceHint}</p>
      </Box>

      <Box title={t.form.inTheBox}>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
          {ITEM_KEYS.map((k) => (
            <label key={k} className="flex min-h-11 cursor-pointer items-center gap-2 border border-ivory/12 px-3 text-sm has-checked:border-gold-300 has-checked:bg-gold-300/10">
              <input type="checkbox" name="includes" value={k} defaultChecked={initial.includes.includes(k)} className="size-4 accent-[#d4a64a]" />
              {names.items[k]}
            </label>
          ))}
        </div>
      </Box>

      <Box title={t.form.description}>
        <Field label={t.form.inArabic} error={err("description_ar")}>
          <textarea name="description_ar" rows={4} maxLength={1000} defaultValue={initial.description_ar} className={`${input} py-2.5 leading-7`} />
        </Field>
        <details className="group">
          <summary className="cursor-pointer text-sm text-gold-300">{t.form.inFrEn}</summary>
          <div className="mt-3 flex flex-col gap-4">
            <Field label={t.form.inFrench} error={err("description_fr")}>
              <textarea name="description_fr" dir="ltr" rows={3} maxLength={1000} defaultValue={initial.description_fr} className={`${input} py-2.5 leading-7`} />
            </Field>
            <Field label={t.form.inEnglish} error={err("description_en")}>
              <textarea name="description_en" dir="ltr" rows={3} maxLength={1000} defaultValue={initial.description_en} className={`${input} py-2.5 leading-7`} />
            </Field>
          </div>
        </details>
        <p className="text-xs leading-5 text-muted">{t.form.descriptionHint}</p>
      </Box>

      <Box title={t.form.state}>
        <Switch name="in_stock" defaultChecked={initial.in_stock} label={t.form.inStock} hint={t.form.inStockHint} />
        <Switch name="is_active" defaultChecked={initial.is_active} label={t.form.active} hint={t.form.activeHint} />
      </Box>

      {state.error && (
        <p role="alert" className="flex items-start gap-2 border border-danger/40 bg-danger/10 px-3 py-2.5 text-sm text-danger">
          <AlertIcon className="mt-0.5 size-4 shrink-0" />
          {state.error}
        </p>
      )}

      <div className="flex flex-wrap items-center gap-3">
        <button type="submit" disabled={pending || videoBusy} className="gem flex-1 disabled:opacity-80">
          <span className="gem-face text-base">{videoBusy ? t.video.wait : pending ? t.common.saving : isNew ? t.form.create : t.form.saveChanges}</span>
        </button>
        <Link href="/admin/products" className="min-h-12 border border-ivory/15 px-5 text-sm leading-12 text-muted">
          {t.common.cancel}
        </Link>
      </div>
      {publicUrl && (
        <a href={publicUrl} target="_blank" rel="noopener noreferrer" className="text-center text-sm text-gold-300 underline underline-offset-4">
          {t.form.viewOnSite}
        </a>
      )}
    </form>
  );
}

function Box({ title, children }: { title: string; children: ReactNode }) {
  return (
    <fieldset className="flex flex-col gap-4 border border-ivory/10 bg-noir-900 p-4">
      <legend className="px-1 text-xs font-semibold tracking-wide text-gold-400">{title}</legend>
      {children}
    </fieldset>
  );
}

function Field({ label, required, error, children }: { label: string; required?: boolean; error?: string; children: ReactNode }) {
  return (
    <label className="block">
      <span className="mb-1.5 block text-sm font-semibold">
        {label} {required && <span className="text-gold-300">*</span>}
      </span>
      {children}
      <Err text={error} />
    </label>
  );
}

function Err({ text }: { text?: string }) {
  return text ? <span className="mt-1.5 block text-sm font-semibold text-danger">{text}</span> : null;
}

function Switch({ name, label, hint, defaultChecked }: { name: string; label: string; hint: string; defaultChecked: boolean }) {
  return (
    <label className="flex cursor-pointer items-start gap-3">
      <input type="checkbox" name={name} defaultChecked={defaultChecked} className="mt-1 size-5 shrink-0 accent-[#d4a64a]" />
      <span>
        <span className="block font-semibold">{label}</span>
        <span className="block text-xs leading-5 text-muted">{hint}</span>
      </span>
    </label>
  );
}
