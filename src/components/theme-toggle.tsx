"use client";

import { Moon, Sun } from "lucide-react";

export function ThemeToggle() {
  function toggleTheme() {
    const next = !document.documentElement.classList.contains("dark");
    document.documentElement.classList.toggle("dark", next);
    try { localStorage.setItem("jarvis-theme", next ? "dark" : "light"); } catch { /* Theme still applies for this page. */ }
  }

  return (
    <button
      type="button"
      onClick={toggleTheme}
      className="focus-ring grid size-11 place-items-center rounded-full border bg-[var(--surface)] text-[var(--muted)] transition hover:text-[var(--foreground)]"
      aria-label="Toggle color theme"
    >
      <Moon size={16} className="dark:hidden" />
      <Sun size={16} className="hidden dark:block" />
    </button>
  );
}
