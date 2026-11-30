"use client"; // Error boundaries must be Client Components

import Link from "next/link";
import { useEffect } from "react";
import { useAdminText } from "@/components/admin/AdminLang";

/** Admin: something failed (often the internet connection or Supabase). */
export default function AdminError({ error, retry }: { error: unknown; retry: () => void }) {
  const { t } = useAdminText();
  useEffect(() => {
    console.error("[admin] page error:", error);
  }, [error]);

  return (
    <main className="flex min-h-svh flex-col items-center justify-center px-4 text-center">
      <p className="font-display text-xl tracking-[0.16em] text-gold-300" dir="ltr">
        ELSANOUR
      </p>
      <h1 className="mt-4 font-heading text-2xl font-bold">{t.errors.title}</h1>
      <p className="mt-2 max-w-sm text-sm leading-6 text-muted">
        {t.errors.text}
      </p>
      <div className="mt-6 flex gap-2">
        <button type="button" onClick={() => retry()} className="min-h-11 border border-gold-300 bg-gold-300 px-5 text-sm font-semibold text-noir-950">
          {t.errors.retry}
        </button>
        <Link href="/admin" className="min-h-11 border border-ivory/15 px-5 text-sm leading-11 text-ivory/80">
          {t.common.orders}
        </Link>
      </div>
    </main>
  );
}
