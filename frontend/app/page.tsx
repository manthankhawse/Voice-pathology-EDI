"use client"

import { useState, useEffect } from "react"
import HeroSection from "@/components/hero-section"
import UploadPanel from "@/components/upload-panel"
import ResultsDashboard from "@/components/results-dashboard"
import ThemeToggle from "@/components/theme-toggle"
import Toast from "@/components/toast"

// --- NEW INTERFACE MATCHING YOUR FASTAPI RESPONSE ---
export interface APIResponse {
  filename: string
  stage1: {
    result: string
    confidence: string // "98.5%"
    shap_plot_base64?: string
    ai_analysis?: string
  }
  stage2: {
    diagnosis?: string
    confidence?: string // "95.2%"
    gradcam_plot_base64?: string
    ai_analysis?: string
  }
  final_report: string
}

export default function Home() {
  const [isDark, setIsDark] = useState(false)
  const [loading, setLoading] = useState(false)
  const [result, setResult] = useState<APIResponse | null>(null)
  const [selectedFile, setSelectedFile] = useState<File | null>(null)
  const [toast, setToast] = useState<{ message: string; type: "success" | "error" } | null>(null)

  useEffect(() => {
    const isDarkMode = window.matchMedia("(prefers-color-scheme: dark)").matches
    setIsDark(isDarkMode)
    if (isDarkMode) document.documentElement.classList.add("dark")
  }, [])

  const toggleTheme = () => {
    setIsDark(!isDark)
    document.documentElement.classList.toggle("dark")
  }

  const showToast = (message: string, type: "success" | "error" = "success") => {
    setToast({ message, type })
    setTimeout(() => setToast(null), 4000)
  }

  const handleFileSelect = (file: File) => {
    setSelectedFile(file)
    setResult(null)
  }

  const handleUpload = async () => {
    if (!selectedFile) {
      showToast("Please select a file first", "error")
      return
    }

    setLoading(true)
    try {
      const formData = new FormData()
      formData.append("file", selectedFile)

      // --- UPDATED URL TO MATCH FASTAPI ---
      const response = await fetch("http://127.0.0.1:8000/analyze", {
        method: "POST",
        body: formData,
      })

      if (!response.ok) throw new Error("Failed to analyze audio")

      const data: APIResponse = await response.json()
      setResult(data)
      showToast("Analysis complete!", "success")
    } catch (error) {
      console.error("Error:", error)
      showToast("Server error. Is FastAPI running?", "error")
      setResult(null)
    } finally {
      setLoading(false)
    }
  }

  const resetAnalysis = () => {
    setResult(null)
    setSelectedFile(null)
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-background via-background to-background text-foreground transition-colors duration-300">
      <div className="fixed top-6 right-6 z-50">
        <ThemeToggle isDark={isDark} onToggle={toggleTheme} />
      </div>

      <main className="max-w-6xl mx-auto px-4 py-8 md:py-16">
        <HeroSection />

          <div className="slide-up">
            <UploadPanel
              onFileSelect={handleFileSelect}
              selectedFile={selectedFile}
              onAnalyze={handleUpload}
              loading={loading}
            />
          </div>

          <div className="slide-up" style={{ animationDelay: "0.1s" }}>
            {result ? (
              <ResultsDashboard result={result} onReset={resetAnalysis} />
            ) : (
              <div className="backdrop-blur-md rounded-2xl border border-border bg-white/10 dark:bg-slate-900/30 h-full flex items-center justify-center min-h-96 shadow-lg">
                <div className="text-center">
                  <p className="text-muted-foreground mb-2">Results will appear here</p>
                  <p className="text-xs text-muted-foreground opacity-70">
                    Supports WAV
                  </p>
                </div>
              </div>
            )}
          </div>
      </main>

      {toast && <Toast message={toast.message} type={toast.type} onClose={() => setToast(null)} />}
    </div>
  )
}