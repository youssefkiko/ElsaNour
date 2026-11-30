import type { Metadata, Viewport } from "next";
import { Bodoni_Moda, Cairo, Scheherazade_New } from "next/font/google";
import { Suspense } from "react";
import { ThemeScript } from "@/components/ThemeScript";
import { AdminLangProvider } from "@/components/admin/AdminLang";
import { ADMIN_LANG_COOKIE } from "@/i18n/adminText";
import { getAdminText } from "@/lib/adminLang";
import "../globals.css";

// The admin is the shop's private back office, in Arabic (right-to-left) by default, or French /
// English with the ع / FR / EN switch (owner request, 2026-11-30). Owner request:
// same look as the shop: same fonts, same colors, and the same morning / evening switch
// (the choice is shared with the site, it is saved under the same name).
const scheherazade = Scheherazade_New({
  variable: "--font-scheherazade",
  subsets: ["arabic", "latin"],
  weight: ["400", "500", "600", "700"],
  display: "swap",
});
const cairo = Cairo({ variable: "--font-cairo", subsets: ["latin"], display: "swap", preload: false });
const bodoni = Bodoni_Moda({ variable: "--font-bodoni", subsets: ["latin"], display: "swap" });

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getAdminText();
  return {
    title: { default: `${t.meta.admin} | Elsanour`, template: t.meta.template },
    robots: { index: false, follow: false },
  };
}

// Sets lang / dir from the saved admin language before anything shows (no flash of the wrong side).
const LANG_SCRIPT = `try{var m=document.cookie.match(/(?:^|; )${ADMIN_LANG_COOKIE}=(ar|fr|en)/),l=m?m[1]:"ar",d=document.documentElement;d.lang=l;d.dir=l==="ar"?"rtl":"ltr"}catch(e){}`;

/** Reads the saved language (needs the request, so it waits inside Suspense). */
async function AdminLang({ children }: { children: React.ReactNode }) {
  const { lang } = await getAdminText();
  return <AdminLangProvider lang={lang}>{children}</AdminLangProvider>;
}

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: dark)", color: "#06140f" },
    { media: "(prefers-color-scheme: light)", color: "#f8f6f1" },
  ],
};

// Admin pages depend on the login: they are allowed to wait for the server.
export const instant = false;

export default function AdminLayout({ children }: LayoutProps<"/admin">) {
  return (
    <html
      lang="ar"
      dir="rtl"
      className={`${scheherazade.variable} ${cairo.variable} ${bodoni.variable} h-full antialiased`}
      // data-theme is set by the theme script (ThemeScript) before React loads
      suppressHydrationWarning
    >
      <body className="min-h-full bg-noir-950 font-sans text-ivory">
        <ThemeScript />
        <script dangerouslySetInnerHTML={{ __html: LANG_SCRIPT }} />
        <Suspense>
          <AdminLang>{children}</AdminLang>
        </Suspense>
      </body>
    </html>
  );
}
