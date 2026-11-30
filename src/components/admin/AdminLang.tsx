"use client";

import { createContext, useContext, useMemo, type ReactNode } from "react";
import {
  ADMIN_LANG_COOKIE,
  ADMIN_LANG_LABELS,
  ADMIN_LANGS,
  adminText,
  type AdminLang,
  type AdminText,
} from "@/i18n/adminText";

type Value = { lang: AdminLang; t: AdminText };
const AdminLangContext = createContext<Value>({ lang: "ar", t: adminText("ar") });

/** Gives the admin language and texts to the client parts of the admin (forms, buttons). */
export function AdminLangProvider({ lang, children }: { lang: AdminLang; children: ReactNode }) {
  const value = useMemo(() => ({ lang, t: adminText(lang) }), [lang]);
  return <AdminLangContext.Provider value={value}>{children}</AdminLangContext.Provider>;
}

export const useAdminText = () => useContext(AdminLangContext);

/** Saves the admin language for the admin pages (one year) and reloads the page in it. */
function saveAdminLang(next: AdminLang) {
  document.cookie = `${ADMIN_LANG_COOKIE}=${next}; path=/admin; max-age=31536000; samesite=lax`;
  window.location.reload();
}

/** ع / FR / EN: saves the choice (cookie for the admin pages) and reloads the page in that language. */
export function AdminLangSwitch({ className = "" }: { className?: string }) {
  const { lang, t } = useAdminText();
  const choose = (next: AdminLang) => {
    if (next !== lang) saveAdminLang(next);
  };
  return (
    <div role="group" aria-label={t.header.language} className={`flex border border-ivory/15 ${className}`}>
      {ADMIN_LANGS.map((l) => (
        <button
          key={l}
          type="button"
          lang={l}
          onClick={() => choose(l)}
          aria-pressed={l === lang}
          className={`min-h-10 min-w-9 px-2 text-xs font-semibold transition-colors ${
            l === lang ? "bg-gold-300 text-noir-950" : "text-muted hover:text-ivory"
          }`}
        >
          {ADMIN_LANG_LABELS[l]}
        </button>
      ))}
    </div>
  );
}
