"use server";

import { revalidatePath, updateTag } from "next/cache";
import { requireAdmin } from "@/lib/admin";
import { getAdminText } from "@/lib/adminLang";
import { normalizeMoroccanPhone } from "@/lib/order";
import { supabaseAdmin } from "@/lib/supabaseAdmin";

export type SettingsState = { ok?: boolean; error?: string };

const parseMoney = (v: FormDataEntryValue | null, allowEmpty: boolean): number | null | undefined => {
  const s = String(v ?? "").trim().replace(",", ".");
  if (s === "") return allowEmpty ? null : undefined;
  if (!/^\d{1,6}(\.\d{1,2})?$/.test(s)) return undefined;
  return Number(s);
};

/** Delivery fees, free-delivery threshold and the shop WhatsApp number. */
export async function saveDeliverySettings(_prev: SettingsState, formData: FormData): Promise<SettingsState> {
  const { t } = await getAdminText();
  await requireAdmin();
  const casa = parseMoney(formData.get("delivery_fee_casablanca"), false);
  const other = parseMoney(formData.get("delivery_fee_other"), false);
  const free = parseMoney(formData.get("free_delivery_threshold"), true);
  if (casa === undefined || other === undefined || free === undefined) {
    return { error: t.server.settingsNumbers };
  }
  // Shop WhatsApp number (shown on the contact page). Empty = not shown.
  const phoneText = String(formData.get("store_phone") ?? "").trim();
  const storePhone = phoneText === "" ? null : normalizeMoroccanPhone(phoneText);
  if (phoneText !== "" && !storePhone) {
    return { error: t.server.settingsWhatsapp };
  }

  const db = supabaseAdmin();
  if (!db) return { error: t.server.supabaseMissing };
  const { error } = await db
    .from("settings")
    .update({
      delivery_fee_casablanca: casa,
      delivery_fee_other: other,
      free_delivery_threshold: free,
      store_phone: storePhone,
      updated_at: new Date().toISOString(),
    })
    .eq("id", 1);
  if (error) {
    console.error("[admin] settings update failed:", error.message);
    return { error: t.common.saveFailed };
  }
  updateTag("settings");
  revalidatePath("/admin/settings");
  return { ok: true };
}
