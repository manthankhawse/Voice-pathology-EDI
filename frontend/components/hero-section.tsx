"use client"

export default function HeroSection() {
  return (
    <div className="fade-in">
      <div className="text-center">
        <h1 className="text-5xl md:text-6xl font-bold mb-4 bg-gradient-to-r from-primary via-accent to-primary bg-clip-text text-transparent">
          Voice Pathology Detection
        </h1>
        <p className="text-xl text-muted-foreground mb-2">AI-based Voice Pathology Detection</p>
        <p className="text-sm text-muted-foreground max-w-2xl mx-auto">
          Powered by a two-stage ML pipeline for medical-grade insights
        </p>
      </div>

      {/* Animated Background Elements */}
      <div className="absolute top-20 left-10 w-72 h-72 bg-primary/10 rounded-full filter blur-3xl opacity-20 animate-pulse" />
      <div
        className="absolute bottom-20 right-10 w-96 h-96 bg-accent/10 rounded-full filter blur-3xl opacity-20 animate-pulse"
        style={{ animationDelay: "1s" }}
      />
    </div>
  )
}
