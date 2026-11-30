"use client";

import { startTransition, useActionState } from "react";
import type { SettingsState } from "@/app/admin/settings/actions";
import { useAdminText } from "./AdminLang";

type Props = {
  action: (prev: SettingsState, formData: FormData) => Promise<SettingsState>;
  initial: { casa: string; other: string; free: string; phone: string };
};

const input =
  "block h-12 w-full border border-ivory/15 bg-noir-800 px-3 text-base text-ivory outline-none focus:border-gold-300";

export function SettingsForm({ action, initial }: Props) {
  const [state, formAction, pending] = useActionState(action, {});
  const { t } = useAdminText();

  return (
    <form
      noValidate
      onSubmit={(e) => {
        e.preventDefault();
        const data = new FormData(e.currentTarget);
        startTransition(() => formAction(data));
      }}
      className="mt-6 flex flex-col gap-4 border border-ivory/10 bg-noir-900 p-4"
    >
      <label className="block">
        <span className="mb-1.5 block text-sm font-semibold">{t.settings.casablanca}</span>
        <input name="delivery_fee_casablanca" inputMode="decimal" dir="ltr" defaultValue={initial.casa} className={input} />
      </label>
      <label className="block">
        <span className="mb-1.5 block text-sm font-semibold">{t.settings.others}</span>
        <input name="delivery_fee_other" inputMode="decimal" dir="ltr" defaultValue={initial.other} className={input} />
      </label>
      <label className="block">
        <span className="mb-1.5 block text-sm font-semibold">{t.settings.freeFrom}</span>
        <input name="free_delivery_threshold" inputMode="decimal" dir="ltr" defaultValue={initial.free} placeholder={t.settings.freePlaceholder} className={input} />
        <span className="mt-1.5 block text-xs text-muted">{t.settings.freeHint}</span>
      </label>

      <label className="block border-t border-ivory/10 pt-4">
        <span className="mb-1.5 block text-sm font-semibold">{t.settings.whatsapp}</span>
        <input name="store_phone" type="tel" inputMode="tel" dir="ltr" defaultValue={initial.phone} placeholder="06 12 34 56 78" className={input} />
        <span className="mt-1.5 block text-xs text-muted">{t.settings.whatsappHint}</span>
      </label>

      <p aria-live="polite" className={`min-h-5 text-sm ${state.error ? "text-danger" : "text-emerald-300"}`}>
        {state.error ?? (state.ok && !pending ? t.common.savedLive : "")}
      </p>
      <button type="submit" disabled={pending} className="gem w-full disabled:opacity-80">
        <span className="gem-face text-base">{pending ? t.common.saving : t.common.save}</span>
      </button>
    </form>
  );
}
