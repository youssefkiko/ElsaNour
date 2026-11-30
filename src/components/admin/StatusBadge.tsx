"use client";

import { statusStyle, type OrderStatus } from "@/lib/orderStatus";
import { useAdminText } from "./AdminLang";

export function StatusBadge({ status }: { status: OrderStatus }) {
  const { t } = useAdminText();
  return (
    <span className={`inline-flex items-center border px-2 py-0.5 text-xs font-semibold whitespace-nowrap ${statusStyle[status]}`}>
      {t.status[status]}
    </span>
  );
}
