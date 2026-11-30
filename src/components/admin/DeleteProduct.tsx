"use client";

import { useState, useTransition } from "react";
import { deleteProduct } from "@/app/admin/products/actions";
import { fill } from "@/lib/site";
import { useAdminText } from "./AdminLang";

/** "Delete this product" at the bottom of the edit page, with a second tap to confirm. */
export function DeleteProduct({ id, name }: { id: string; name: string }) {
  const [asking, setAsking] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const { t } = useAdminText();

  const remove = () =>
    start(async () => {
      setError(null);
      const res = await deleteProduct(id); // redirects to the list when it works
      if (res?.error) setError(res.error);
    });

  return (
    <section className="mt-10 border border-danger/30 p-4">
      {!asking ? (
        <button
          type="button"
          onClick={() => setAsking(true)}
          className="flex min-h-12 w-full items-center justify-center gap-2 border border-danger/60 text-sm font-semibold text-danger hover:bg-danger/5"
        >
          {t.del.button}
        </button>
      ) : (
        <div role="alertdialog" aria-labelledby="delete-q" className="flex flex-col gap-3">
          <p id="delete-q" className="text-sm leading-6 text-ivory">
            {fill(t.del.question, { name })}
            <br />
            <span className="text-muted">{t.del.hideInstead}</span>
          </p>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={remove}
              disabled={pending}
              className="min-h-12 flex-1 bg-danger px-4 text-sm font-bold text-noir-950 disabled:opacity-60"
            >
              {pending ? t.del.deleting : t.del.yes}
            </button>
            <button
              type="button"
              onClick={() => setAsking(false)}
              disabled={pending}
              className="min-h-12 flex-1 border border-ivory/20 px-4 text-sm text-ivory"
            >
              {t.del.no}
            </button>
          </div>
        </div>
      )}
      {error && (
        <p role="alert" className="mt-2 text-sm text-danger">
          {error}
        </p>
      )}
    </section>
  );
}
