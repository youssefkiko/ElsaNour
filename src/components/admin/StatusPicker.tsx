"use client";

import { useActionState } from "react";
import type { SaveState } from "@/app/admin/actions";
import { ORDER_STATUSES, statusStyle, type OrderStatus } from "@/lib/orderStatus";
import { useAdminText } from "./AdminLang";

type Props = {
  current: OrderStatus;
  action: (prev: SaveState, formData: FormData) => Promise<SaveState>;
};

/** One tap = new status (big buttons, made for the phone). */
export function StatusPicker({ current, action }: Props) {
  const [state, formAction, pending] = useActionState(action, {});
  const { t } = useAdminText();

  return (
    <form action={formAction}>
      <fieldset disabled={pending} className="grid grid-cols-2 gap-2 sm:grid-cols-3">
        <legend className="sr-only">{t.order.changeStatus}</legend>
        {ORDER_STATUSES.map((s) => {
          const active = s === current;
          return (
            <button
              key={s}
              type="submit"
              name="status"
              value={s}
              aria-pressed={active}
              className={`min-h-12 border px-3 text-sm font-semibold transition-colors disabled:opacity-60 ${
                active ? statusStyle[s] + " ring-1 ring-current" : "border-ivory/12 text-ivory/80 hover:border-gold-400/40"
              }`}
            >
              {active && <span aria-hidden="true">✓ </span>}
              {t.status[s]}
            </button>
          );
        })}
      </fieldset>
      <p aria-live="polite" className={`mt-2 min-h-5 text-sm ${state.error ? "text-danger" : "text-gold-200"}`}>
        {pending ? t.common.saving : state.error ? state.error : state.ok ? t.common.saved : ""}
      </p>
    </form>
  );
}
