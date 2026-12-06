"use client";
import { useEffect, useState } from "react";
import { Moon, Sun, Monitor } from "lucide-react";
import { Button } from "@/components/ui/button";

type Theme = "light" | "dark" | "system";

export function useTheme() {
  const [theme, setTheme] = useState<Theme>("system");
  const [resolved, setResolved] = useState<"light" | "dark">("light");

  useEffect(() => {
    const stored = (localStorage.getItem("mb-theme") as Theme | null) ?? "system";
    setTheme(stored);
    apply(stored);
  }, []);

  function apply(t: Theme) {
    const dark = t === "dark" || (t === "system" && window.matchMedia("(prefers-color-scheme: dark)").matches);
    document.documentElement.classList.toggle("dark", dark);
    setResolved(dark ? "dark" : "light");
  }

  function toggle() {
    const next: Theme = resolved === "dark" ? "light" : "dark";
    localStorage.setItem("mb-theme", next);
    setTheme(next);
    apply(next);
  }

  useEffect(() => {
    const mq = window.matchMedia("(prefers-color-scheme: dark)");
    const handler = () => { if (theme === "system") apply("system"); };
    mq.addEventListener("change", handler);
    return () => mq.removeEventListener("change", handler);
  }, [theme]);

  return { theme, resolved, toggle };
}

export function ThemeToggle({ className }: { className?: string }) {
  const { resolved, toggle } = useTheme();
  return (
    <Button variant="ghost" size="icon" onClick={toggle} aria-label="Basculer le thème clair/sombre" title="Thème clair/sombre" className={className}>
      <span className="relative block h-[18px] w-[18px]">
        <Sun className={`absolute inset-0 h-[18px] w-[18px] transition-all duration-500 ${resolved === "light" ? "rotate-0 scale-100 opacity-100" : "-rotate-90 scale-0 opacity-0"}`} />
        <Moon className={`absolute inset-0 h-[18px] w-[18px] transition-all duration-500 ${resolved === "dark" ? "rotate-0 scale-100 opacity-100" : "rotate-90 scale-0 opacity-0"}`} />
      </span>
    </Button>
  );
}
