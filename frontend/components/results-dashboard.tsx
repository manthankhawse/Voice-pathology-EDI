"use client"

import { useState, useEffect } from "react"
import { 
  CheckCircle, AlertCircle, RotateCcw, Activity, 
  FileText, BrainCircuit, Maximize2, X 
} from "lucide-react"
import type { APIResponse } from "@/app/page"
import ReactMarkdown from "react-markdown"

interface ResultsDashboardProps {
  result: APIResponse
  onReset: () => void
}

export default function ResultsDashboard({ result, onReset }: ResultsDashboardProps) {
  const [showStage2, setShowStage2] = useState(false)
  const [zoomedImage, setZoomedImage] = useState<string | null>(null)
  
  const isHealthy = result.stage1.result === "Healthy"

  useEffect(() => {
    if (!isHealthy) {
      const timer = setTimeout(() => setShowStage2(true), 600)
      return () => clearTimeout(timer)
    }
  }, [isHealthy])

  // Helper for percentage bar
  const getConfidenceValue = (confStr?: string) => {
    return parseFloat(confStr?.replace("%", "") || "0")
  }

  return (
    <div className="space-y-8 animate-in fade-in slide-in-from-bottom-4 duration-700 pb-12">
      
      {/* --- IMAGE ZOOM MODAL --- */}
      {zoomedImage && (
        <div 
          className="fixed inset-0 z-[100] bg-black/90 backdrop-blur-sm flex items-center justify-center p-4 animate-in fade-in duration-200"
          onClick={() => setZoomedImage(null)}
        >
          <button 
            onClick={() => setZoomedImage(null)}
            className="absolute top-6 right-6 text-white/70 hover:text-white transition-colors"
          >
            <X className="w-8 h-8" />
          </button>
          <img 
            src={`data:image/png;base64,${zoomedImage}`} 
            alt="Detailed Analysis" 
            className="max-w-full max-h-[90vh] object-contain rounded-lg shadow-2xl"
            onClick={(e) => e.stopPropagation()} 
          />
        </div>
      )}

      {/* --- STAGE 1: SCREENING CARD --- */}
      <div className={`rounded-3xl border overflow-hidden transition-all duration-500 ${
        isHealthy 
          ? "border-emerald-500/20 bg-emerald-500/5 shadow-lg shadow-emerald-500/5" 
          : "border-amber-500/20 bg-amber-500/5 shadow-lg shadow-amber-500/5"
      }`}>
        {/* Header Bar */}
        <div className={`px-6 py-4 border-b flex flex-wrap items-center justify-between gap-4 ${
           isHealthy ? "border-emerald-500/10 bg-emerald-500/10" : "border-amber-500/10 bg-amber-500/10"
        }`}>
          <div className="flex items-center gap-3">
            {isHealthy ? <CheckCircle className="text-emerald-500 w-6 h-6" /> : <AlertCircle className="text-amber-500 w-6 h-6" />}
            <div>
              <div className="text-xs font-bold uppercase tracking-wider opacity-70">Initial Screening</div>
              <div className={`text-2xl font-bold leading-none ${isHealthy ? "text-emerald-500" : "text-amber-500"}`}>
                {result.stage1.result}
              </div>
            </div>
          </div>
          
          <div className="flex items-center gap-3 bg-background/40 px-3 py-1.5 rounded-lg border border-border/10">
            <span className="text-xs font-medium opacity-70">Confidence</span>
            <span className="font-mono font-bold">{result.stage1.confidence}</span>
          </div>
        </div>

        {/* Content Area */}
        {!isHealthy && result.stage1.shap_plot_base64 && (
          <div className="p-6 grid grid-cols-1 lg:grid-cols-5 gap-8">
            {/* LARGE IMAGE AREA (3 Columns) */}
            <div className="lg:col-span-3 relative group">
              <div 
                className="rounded-xl overflow-hidden border border-border/40 bg-white shadow-sm cursor-zoom-in relative"
                onClick={() => setZoomedImage(result.stage1.shap_plot_base64!)}
              >
                 {/* Hover Overlay */}
                <div className="absolute inset-0 bg-black/0 group-hover:bg-black/10 transition-colors flex items-center justify-center">
                  <Maximize2 className="text-white opacity-0 group-hover:opacity-100 transition-opacity drop-shadow-md" />
                </div>
                <img 
                  src={`data:image/png;base64,${result.stage1.shap_plot_base64}`} 
                  alt="SHAP Analysis" 
                  className="w-full h-auto object-cover"
                />
              </div>
              <div className="mt-2 flex items-center gap-2 text-xs text-muted-foreground">
                <Activity className="w-3 h-3" />
                <span>Frequency Importance (SHAP) - Click to zoom</span>
              </div>
            </div>

            {/* TEXT ANALYSIS AREA (2 Columns) */}
            <div className="lg:col-span-2 flex flex-col justify-center">
              <h4 className="font-semibold text-lg mb-3 flex items-center gap-2">
                <BrainCircuit className="w-5 h-5 text-amber-500" />
                AI Interpretation
              </h4>
              <div className="prose prose-sm dark:prose-invert bg-background/40 p-4 rounded-xl border border-border/30">
                <p className="text-sm leading-relaxed text-muted-foreground">
                  {result.stage1.ai_analysis}
                </p>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* --- STAGE 2: DIAGNOSIS CARD --- */}
      {!isHealthy && (
        <div className={`transition-all duration-700 ${showStage2 ? "opacity-100 translate-y-0" : "opacity-0 translate-y-8"}`}>
          <div className="rounded-3xl border border-rose-500/20 bg-rose-500/5 shadow-lg shadow-rose-500/5 overflow-hidden">
             {/* Header Bar */}
            <div className="px-6 py-4 border-b border-rose-500/10 bg-rose-500/10 flex flex-wrap items-center justify-between gap-4">
              <div className="flex items-center gap-3">
                <BrainCircuit className="text-rose-500 w-6 h-6" />
                <div>
                  <div className="text-xs font-bold uppercase tracking-wider opacity-70">Pathology ID</div>
                  <div className="text-2xl font-bold leading-none text-rose-500">
                    {result.stage2.diagnosis}
                  </div>
                </div>
              </div>
              
              <div className="flex items-center gap-3 bg-background/40 px-3 py-1.5 rounded-lg border border-border/10">
                <span className="text-xs font-medium opacity-70">Match Score</span>
                <span className="font-mono font-bold">{result.stage2.confidence}</span>
              </div>
            </div>

            {/* Content Area */}
            {result.stage2.gradcam_plot_base64 && (
              <div className="p-6 grid grid-cols-1 lg:grid-cols-5 gap-8">
                 {/* LARGE IMAGE AREA (3 Columns) */}
                 <div className="lg:col-span-3 relative group">
                  <div 
                    className="rounded-xl overflow-hidden border border-border/40 bg-white shadow-sm cursor-zoom-in relative"
                    onClick={() => setZoomedImage(result.stage2.gradcam_plot_base64!)}
                  >
                    <div className="absolute inset-0 bg-black/0 group-hover:bg-black/10 transition-colors flex items-center justify-center">
                      <Maximize2 className="text-white opacity-0 group-hover:opacity-100 transition-opacity drop-shadow-md" />
                    </div>
                    <img 
                      src={`data:image/png;base64,${result.stage2.gradcam_plot_base64}`} 
                      alt="Grad-CAM Heatmap" 
                      className="w-full h-auto object-cover"
                    />
                  </div>
                  <div className="mt-2 flex items-center gap-2 text-xs text-muted-foreground">
                    <Activity className="w-3 h-3" />
                    <span>Neural Attention (Grad-CAM) - Click to zoom</span>
                  </div>
                </div>

                {/* TEXT ANALYSIS AREA (2 Columns) */}
                <div className="lg:col-span-2 flex flex-col justify-center">
                  <h4 className="font-semibold text-lg mb-3 flex items-center gap-2">
                    <FileText className="w-5 h-5 text-rose-500" />
                    Visual Evidence
                  </h4>
                  <div className="prose prose-sm dark:prose-invert bg-background/40 p-4 rounded-xl border border-border/30">
                    <p className="text-sm leading-relaxed text-muted-foreground">
                      {result.stage2.ai_analysis}
                    </p>
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* --- FINAL REPORT --- */}
      <div className="rounded-3xl border border-border/60 bg-card/50 shadow-sm overflow-hidden relative">
        <div className="absolute left-0 top-0 bottom-0 w-1.5 bg-gradient-to-b from-primary to-blue-600"></div>
        <div className="p-8">
          <div className="flex items-center gap-3 mb-6">
            <div className="bg-primary/10 p-2 rounded-lg text-primary">
              <FileText className="w-6 h-6" />
            </div>
            <h3 className="font-semibold text-2xl tracking-tight text-foreground">Clinical Summary Report</h3>
          </div>
          
          <div className="bg-background/50 rounded-2xl p-6 border border-border/40">
            <ReactMarkdown
            components={{
              // Using 'any' type here bypasses the Strict TypeScript checks 
              // regarding 'node' and 'level' props that ReactMarkdown passes automatically.
              h1: (props: any) => <h1 className="text-2xl font-bold mb-4 text-foreground border-b pb-2" {...props} />,
              h2: (props: any) => <h2 className="text-lg font-semibold mt-6 mb-3 text-foreground" {...props} />,
              h3: (props: any) => <h3 className="text-md font-medium mt-4 mb-2 text-foreground" {...props} />,
              p: (props: any) => <p className="text-sm text-muted-foreground leading-relaxed mb-4" {...props} />,
              ul: (props: any) => <ul className="list-disc pl-5 mb-4 space-y-1 text-sm text-muted-foreground" {...props} />,
              ol: (props: any) => <ol className="list-decimal pl-5 mb-4 space-y-1 text-sm text-muted-foreground" {...props} />,
              li: (props: any) => <li className="pl-1" {...props} />,
              strong: (props: any) => <strong className="font-semibold text-foreground" {...props} />,
              em: (props: any) => <em className="italic text-accent" {...props} />,
            }}
          >
            {result.final_report}
          </ReactMarkdown>
          </div>
        </div>
      </div>

      <button
        onClick={onReset}
        className="w-full py-4 rounded-2xl font-bold transition-all 
        bg-primary text-primary-foreground hover:bg-primary/90 active:scale-[0.99]
        flex items-center justify-center gap-2 shadow-lg shadow-primary/20"
      >
        <RotateCcw className="w-5 h-5" />
        Analyze New File
      </button>
    </div>
  )
}