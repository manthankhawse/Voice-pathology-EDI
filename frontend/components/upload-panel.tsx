"use client"

import type React from "react"

import { useRef, useState } from "react"
import { Cloud, FileAudio, X } from "lucide-react"

interface UploadPanelProps {
  onFileSelect: (file: File) => void
  selectedFile: File | null
  onAnalyze: () => void
  loading: boolean
}

export default function UploadPanel({ onFileSelect, selectedFile, onAnalyze, loading }: UploadPanelProps) {
  const fileInputRef = useRef<HTMLInputElement>(null)
  const [isDragActive, setIsDragActive] = useState(false)

  const handleDrag = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault()
    e.stopPropagation()
    setIsDragActive(e.type === "dragenter" || e.type === "dragover")
  }

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault()
    e.stopPropagation()
    setIsDragActive(false)

    const files = e.dataTransfer.files
    if (files && files[0]) {
      const file = files[0]
      if (file.type.startsWith("audio/")) {
        onFileSelect(file)
      }
    }
  }

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files
    if (files && files[0]) {
      onFileSelect(files[0])
    }
  }

  const formatFileSize = (bytes: number) => {
    if (bytes === 0) return "0 Bytes"
    const k = 1024
    const sizes = ["Bytes", "KB", "MB"]
    const i = Math.floor(Math.log(bytes) / Math.log(k))
    return Math.round((bytes / Math.pow(k, i)) * 100) / 100 + " " + sizes[i]
  }

  return (
    <div className="backdrop-blur-md rounded-2xl border border-border bg-white/10 dark:bg-slate-900/30 dark:border-purple-500/20 p-8 scale-in">
      <h2 className="text-2xl font-bold mb-6">Upload Audio</h2>

      {!selectedFile ? (
        <div
          onDragEnter={handleDrag}
          onDragLeave={handleDrag}
          onDragOver={handleDrag}
          onDrop={handleDrop}
          className={`border-2 border-dashed rounded-xl p-8 text-center transition-all cursor-pointer ${
            isDragActive ? "border-primary bg-primary/5" : "border-border hover:border-primary hover:bg-primary/2"
          }`}
          onClick={() => fileInputRef.current?.click()}
        >
          <Cloud
            className={`w-12 h-12 mx-auto mb-4 transition-colors ${
              isDragActive ? "text-primary" : "text-muted-foreground"
            }`}
          />
          <p className="font-semibold mb-2">Drag and drop your audio file</p>
          <p className="text-sm text-muted-foreground">or click to browse (WAV, MP3, etc.)</p>
          <input ref={fileInputRef} type="file" accept="audio/*" onChange={handleFileSelect} className="hidden" />
        </div>
      ) : (
        <div className="space-y-4">
          <div className="backdrop-blur-md rounded-lg border border-border bg-white/10 dark:bg-slate-900/30 p-4 flex items-center justify-between">
            <div className="flex items-center gap-3">
              <FileAudio className="w-6 h-6 text-accent" />
              <div className="text-left">
                <p className="font-semibold text-sm">{selectedFile.name}</p>
                <p className="text-xs text-muted-foreground">{formatFileSize(selectedFile.size)}</p>
              </div>
            </div>
            <button
              onClick={() => onFileSelect(null as any)}
              className="p-1 hover:bg-destructive/20 rounded-lg transition-colors"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>
      )}

      <button
        onClick={onAnalyze}
        disabled={!selectedFile || loading}
        className={`w-full mt-6 py-3 px-6 rounded-lg font-semibold transition-all ${
          !selectedFile || loading
            ? "bg-muted text-muted-foreground cursor-not-allowed"
            : "bg-gradient-to-r from-primary to-accent text-primary-foreground hover:shadow-lg hover:shadow-primary/25 active:scale-95"
        }`}
      >
        {loading ? (
          <div className="flex items-center justify-center gap-2">
            <div className="w-4 h-4 border-2 border-transparent border-t-current rounded-full animate-spin" />
            Analyzing...
          </div>
        ) : (
          "Analyze Audio"
        )}
      </button>

      {loading && (
        <div className="mt-4 p-4 backdrop-blur-md rounded-lg border border-border bg-white/10 dark:bg-slate-900/30">
          <p className="text-sm text-center text-muted-foreground">
            Processing your audio with our two-stage ML pipeline...
          </p>
          <div className="w-full bg-muted rounded-full h-1 mt-3 overflow-hidden">
            <div
              className="h-full bg-accent animate-pulse"
              style={{
                width: "100%",
                animation: "pulse 2s infinite",
              }}
            />
          </div>
        </div>
      )}
    </div>
  )
}
