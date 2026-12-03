import { ArrowRight, LockKeyhole } from "lucide-react";
import { redirect } from "next/navigation";
import { signIn } from "@/lib/auth";
import { isLocalPreviewConfigured } from "@/lib/local-preview";

export default function SignInPage() {
  async function authenticate() {
    "use server";
    await signIn("google", { redirectTo: "/dashboard" });
  }
  async function preview() {
    "use server";
    if (isLocalPreviewConfigured()) redirect("/dashboard");
  }
  const local = isLocalPreviewConfigured();

  return <main className="grid min-h-dvh place-items-center p-4 sm:p-6">
    <section className="card w-full max-w-md p-5 sm:p-8">
      <span className="mb-5 inline-grid size-9 place-items-center rounded-md bg-[var(--action)] text-lg font-extrabold text-[var(--action-text)]" aria-hidden="true">J</span>
      <h1 className="page-title">Sign in to Jarvis</h1>
      <p className="mt-3 text-sm leading-relaxed text-[var(--muted)]">{local ? "Open the private workspace on this device." : "Use the Google account authorized for this workspace."}</p>
      <form action={local ? preview : authenticate} className="mt-5">
        <button className="button-primary focus-ring w-full justify-between">{local ? "Open local preview" : "Continue with Google"}<ArrowRight size={16} aria-hidden="true" /></button>
      </form>
      <p className="mt-4 flex items-center gap-2 text-xs text-[var(--muted)]"><LockKeyhole size={14} aria-hidden="true" />One-user access</p>
    </section>
  </main>;
}
