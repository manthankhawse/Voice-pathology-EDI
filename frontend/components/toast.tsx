"use client"

import { CheckCircle, AlertCircle, X } from "lucide-react"
import { useEffect, useState } from "react"

interface ToastProps {
  message: string
  type: "success" | "error"
  onClose: () => void
}

export default function Toast({ message, type, onClose }: ToastProps) {
  const [isExiting, setIsExiting] = useState(false)

  useEffect(() => {
    const timer = setTimeout(() => {
      setIsExiting(true)
      setTimeout(onClose, 300)
    }, 4000)
    return () => clearTimeout(timer)
  }, [onClose])

  return (
    <div
      className={`fixed bottom-6 right-6 backdrop-blur-md rounded-lg border border-border bg-white/10 dark:bg-slate-900/30 px-6 py-4 flex items-center gap-3 transition-all duration-300 ${
        isExiting ? "opacity-0 translate-y-2" : "opacity-100 translate-y-0"
      }`}
    >
      {type === "success" ? (
        <CheckCircle className="w-5 h-5 text-accent flex-shrink-0" />
      ) : (
        <AlertCircle className="w-5 h-5 text-amber-500 flex-shrink-0" />
      )}
      <p className="text-sm font-medium">{message}</p>
      <button
        onClick={() => {
          setIsExiting(true)
          setTimeout(onClose, 300)
        }}
        className="ml-2 p-1 hover:bg-muted rounded transition-colors"
      >
        <X className="w-4 h-4" />
      </button>
    </div>
  )
}
