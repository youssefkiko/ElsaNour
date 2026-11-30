"use client";

import { useState, useTransition } from "react";
import { deleteProduct } from "@/app/admin/products/actions";

/** "Delete this product" at the bottom of the edit page, with a second tap to confirm. */
export function DeleteProduct({ id, name }: { id: string; name: string }) {
  const [asking, setAsking] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();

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
          🗑 حذف هذا المنتج
        </button>
      ) : (
        <div role="alertdialog" aria-labelledby="delete-q" className="flex flex-col gap-3">
          <p id="delete-q" className="text-sm leading-6 text-ivory">
            واش متأكد بغيتي تحذف <b>«{name}»</b>؟ غادي يتمسح نهائيًا مع الصور والفيديو ديالو، وما يمكنش يرجع.
            الطلبات القديمة ما كتتأثرش.
            <br />
            <span className="text-muted">إلا بغيتي غير تخبيه من الموقع، طفي «ظاهر في الموقع» بلاصة الحذف.</span>
          </p>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={remove}
              disabled={pending}
              className="min-h-12 flex-1 bg-danger px-4 text-sm font-bold text-noir-950 disabled:opacity-60"
            >
              {pending ? "جارٍ الحذف…" : "نعم، احذفو"}
            </button>
            <button
              type="button"
              onClick={() => setAsking(false)}
              disabled={pending}
              className="min-h-12 flex-1 border border-ivory/20 px-4 text-sm text-ivory"
            >
              لا، رجع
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
