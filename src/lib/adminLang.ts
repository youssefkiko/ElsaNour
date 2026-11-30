import "server-only";
import { cookies } from "next/headers";
import { ADMIN_LANG_COOKIE, adminText, isAdminLang, type AdminLang, type AdminText } from "@/i18n/adminText";

/** The admin language chosen with the ع / FR / EN switch (Arabic by default). */
export async function getAdminLang(): Promise<AdminLang> {
  const value = (await cookies()).get(ADMIN_LANG_COOKIE)?.value;
  return isAdminLang(value) ? value : "ar";
}

/** The admin language and its texts, for server pages and server actions. */
export async function getAdminText(): Promise<{ lang: AdminLang; t: AdminText }> {
  const lang = await getAdminLang();
  return { lang, t: adminText(lang) };
}
