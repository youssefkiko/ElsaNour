import type { Metadata } from "next";
import { AdminLangSwitch } from "@/components/admin/AdminLang";
import { LoginForm } from "@/components/admin/LoginForm";
import { getAdminText } from "@/lib/adminLang";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getAdminText()).t.login.metaTitle };
}

// Admin login. The proxy sends a logged-in admin straight to /admin.
export default async function AdminLoginPage() {
  const { t } = await getAdminText();
  return (
    <main className="flex min-h-svh items-center justify-center px-4 py-12">
      <div className="w-full max-w-sm">
        <AdminLangSwitch className="mb-8 ms-auto w-fit" />
        <div className="text-center">
          <p className="font-display text-2xl tracking-[0.18em] text-gold-300" dir="ltr">
            ELSANOUR
          </p>
          <h1 className="mt-3 font-heading text-2xl font-bold">{t.login.title}</h1>
          <p className="mt-2 text-sm text-muted">{t.login.intro}</p>
        </div>
        <LoginForm />
      </div>
    </main>
  );
}
