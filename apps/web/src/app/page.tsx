import Link from "next/link";
import { APP_NAME, APP_TAGLINE } from "@aiboss/shared";

export default function HomePage() {
  return (
    <div className="min-h-[100dvh] flex flex-col">
      <header className="border-b border-border px-6 py-4 flex items-center justify-between max-w-7xl mx-auto w-full">
        <div className="flex items-center gap-3">
          <div className="w-8 h-8 rounded-lg bg-primary flex items-center justify-center text-primary-foreground text-sm font-semibold">
            AB
          </div>
          <span className="font-semibold tracking-tight">{APP_NAME}</span>
        </div>
        <nav className="flex items-center gap-6 text-sm text-muted-foreground">
          <Link href="/dashboard" className="hover:text-foreground transition-colors">
            Dashboard
          </Link>
          <Link href="/api/docs" className="hover:text-foreground transition-colors">
            API
          </Link>
        </nav>
      </header>

      <main className="flex-1 flex flex-col items-center justify-center px-6 py-24 max-w-3xl mx-auto text-center">
        <p className="text-sm text-primary font-medium mb-4 tracking-wide uppercase">
          AI Business Operating System
        </p>
        <h1 className="text-4xl md:text-6xl font-semibold tracking-tighter leading-none mb-6">
          {APP_NAME}
        </h1>
        <p className="text-lg text-muted-foreground leading-relaxed max-w-[50ch] mb-10">
          {APP_TAGLINE} Operate your entire business through voice, chat, and WhatsApp — without learning ERP menus.
        </p>
        <div className="flex gap-4">
          <Link
            href="/dashboard"
            className="inline-flex items-center justify-center rounded-xl bg-primary px-6 py-3 text-sm font-medium text-primary-foreground hover:opacity-90 transition-opacity"
          >
            Open Admin Panel
          </Link>
          <Link
            href="/api/docs"
            className="inline-flex items-center justify-center rounded-xl border border-border bg-card px-6 py-3 text-sm font-medium hover:bg-muted transition-colors"
          >
            API Documentation
          </Link>
        </div>
      </main>
    </div>
  );
}
