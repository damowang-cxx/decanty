"use client";

import { useRef, useState, useEffect } from "react";
import { Monitor, Moon, Sun, Palette, ChevronDown, Check } from "lucide-react";
import { useTheme, type Theme } from "./theme-provider";
import { clsx } from "clsx";

const THEMES: { id: Theme; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
  { id: "system", label: "System", icon: Monitor },
  { id: "light", label: "Light", icon: Sun },
  { id: "dark", label: "Dark", icon: Moon },
  { id: "yellow", label: "Yellow (Refined)", icon: Palette },
  { id: "cyberpunk", label: "Cyberpunk", icon: Palette },
];

export function ThemeSwitcher() {
  const { theme, setTheme } = useTheme();
  const [isOpen, setIsOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    };
    
    if (isOpen) {
        document.addEventListener("mousedown", handleClickOutside);
    }
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, [isOpen]);

  const currentThemeConf = THEMES.find((t) => t.id === theme) || THEMES[0];
  const CurrentIcon = currentThemeConf.icon;

  return (
    <div className="relative" ref={menuRef}>
      <button
        onClick={() => setIsOpen(!isOpen)}
        className="flex items-center gap-1.5 h-8 px-2.5 rounded-lg border border-[var(--color-line)] bg-[var(--color-surface-panel)] text-sm text-[var(--color-muted)] transition hover:text-[var(--color-ink)] hover:bg-[var(--color-surface-hover)]"
        aria-label="Switch Theme"
      >
        <CurrentIcon className="w-3.5 h-3.5" />
        <span className="hidden sm:inline-block max-w-[80px] truncate">{currentThemeConf.label}</span>
        <ChevronDown className="w-3 h-3 opacity-70" />
      </button>

      {isOpen && (
        <div className="absolute right-0 mt-1.5 w-48 rounded-xl border border-[var(--color-line)] bg-[var(--color-surface-backdrop)] p-1.5 shadow-[var(--shadow-soft)] backdrop-blur-md z-50 animate-in fade-in zoom-in-95 duration-100">
          <div className="px-2 py-1.5 text-xs font-semibold uppercase tracking-wider text-[var(--color-muted)]">
            Theme
          </div>
          <div className="flex flex-col gap-0.5">
            {THEMES.map(({ id, label, icon: Icon }) => (
              <button
                key={id}
                onClick={() => {
                  setTheme(id);
                  setIsOpen(false);
                }}
                className={clsx(
                  "flex items-center gap-2.5 w-full rounded-md px-2 py-1.5 text-left text-sm transition-colors",
                  theme === id 
                    ? "bg-[var(--color-surface-selected)] text-[var(--color-ink)]"
                    : "text-[var(--color-muted)] hover:bg-[var(--color-surface-hover)] hover:text-[var(--color-ink)]"
                )}
              >
                <Icon className="w-4 h-4 opacity-70" />
                <span className="flex-1">{label}</span>
                {theme === id && <Check className="w-3.5 h-3.5 text-[var(--color-ink)]" />}
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
