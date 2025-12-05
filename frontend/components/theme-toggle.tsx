"use client"

import { Moon, Sun } from "lucide-react"

interface ThemeToggleProps {
  isDark: boolean
  onToggle: () => void
}

export default function ThemeToggle({ isDark, onToggle }: ThemeToggleProps) {
  return (
    <button
      onClick={onToggle}
      className="backdrop-blur-md rounded-full border border-border bg-white/10 dark:bg-slate-900/30 p-3 hover:bg-primary/10 transition-all"
      aria-label="Toggle theme"
    >
      {isDark ? <Sun className="w-5 h-5 text-accent" /> : <Moon className="w-5 h-5 text-primary" />}
    </button>
  )
}
