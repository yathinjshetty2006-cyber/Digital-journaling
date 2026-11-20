import React from "react";
import { BackgroundAmbiance } from "../types";

interface BackgroundCanvasProps {
  ambiance: BackgroundAmbiance;
  intensity: number; // 20 to 100
  animated: boolean;
  theme: "light" | "dark";
  primaryColor?: string;
  accentColor?: string;
}

export default function BackgroundCanvas({
  ambiance,
  intensity,
  animated,
  theme,
  primaryColor = "#10b981",
  accentColor = "#8b5cf6",
}: BackgroundCanvasProps) {
  const opacityMultiplier = Math.max(0.2, Math.min(1.0, intensity / 100));
  const isDark = theme === "dark";

  return (
    <div
      aria-hidden="true"
      className="fixed inset-0 pointer-events-none z-0 overflow-hidden select-none transition-opacity duration-700"
      style={{ opacity: opacityMultiplier }}
    >
      {/* 1. Ambient Aurora Mesh Glow */}
      {ambiance === "aurora" && (
        <div className="absolute inset-0 w-full h-full">
          {/* Top-Left Primary Theme Glow Orb */}
          <div
            className={`absolute -top-32 -left-32 w-[600px] h-[600px] rounded-full blur-[130px] ${
              animated ? "animate-pulse" : ""
            }`}
            style={{
              animationDuration: "10s",
              backgroundColor: primaryColor,
              opacity: isDark ? 0.16 : 0.22,
            }}
          />

          {/* Center-Right Accent Theme Orb */}
          <div
            className={`absolute top-1/3 -right-36 w-[650px] h-[650px] rounded-full blur-[140px] ${
              animated ? "animate-pulse" : ""
            }`}
            style={{
              animationDuration: "14s",
              animationDelay: "2s",
              backgroundColor: accentColor,
              opacity: isDark ? 0.14 : 0.18,
            }}
          />

          {/* Bottom-Center Soft Blended Orb */}
          <div
            className={`absolute -bottom-36 left-1/4 w-[700px] h-[700px] rounded-full blur-[150px] ${
              animated ? "animate-pulse" : ""
            }`}
            style={{
              animationDuration: "12s",
              animationDelay: "4s",
              backgroundColor: primaryColor,
              opacity: isDark ? 0.1 : 0.14,
            }}
          />

          {/* Soft vignette gradient */}
          <div className="absolute inset-0 bg-radial from-transparent via-transparent to-black/10 dark:to-black/30" />
        </div>
      )}

      {/* 2. Technical Coordinate Grid */}
      {ambiance === "technical-grid" && (
        <div className="absolute inset-0 w-full h-full">
          <svg className="w-full h-full" xmlns="http://www.w3.org/2000/svg">
            <defs>
              <pattern
                id="tech-subgrid"
                width="20"
                height="20"
                patternUnits="userSpaceOnUse"
              >
                <path
                  d="M 20 0 L 0 0 0 20"
                  fill="none"
                  stroke={isDark ? "rgba(255,255,255,0.03)" : "rgba(0,0,0,0.03)"}
                  strokeWidth="0.5"
                />
              </pattern>
              <pattern
                id="tech-grid"
                width="80"
                height="80"
                patternUnits="userSpaceOnUse"
              >
                <rect width="80" height="80" fill="url(#tech-subgrid)" />
                <path
                  d="M 80 0 L 0 0 0 80"
                  fill="none"
                  stroke={primaryColor}
                  strokeOpacity={isDark ? 0.14 : 0.16}
                  strokeWidth="1"
                />
                {/* Crosshairs */}
                <path
                  d="M 0 4 L 0 -4 M -4 0 L 4 0"
                  fill="none"
                  stroke={primaryColor}
                  strokeOpacity={isDark ? 0.34 : 0.42}
                  strokeWidth="1"
                />
              </pattern>
            </defs>
            <rect width="100%" height="100%" fill="url(#tech-grid)" />
          </svg>
          {/* Subtle central radial mask so grid fades gently at edges */}
          <div className="absolute inset-0 bg-radial from-transparent via-transparent to-white/60 dark:to-[#07090D]/80" />
        </div>
      )}

      {/* 3. Swiss Dot Matrix */}
      {ambiance === "dot-matrix" && (
        <div className="absolute inset-0 w-full h-full">
          <svg className="w-full h-full" xmlns="http://www.w3.org/2000/svg">
            <defs>
              <pattern
                id="dot-matrix-pattern"
                width="24"
                height="24"
                patternUnits="userSpaceOnUse"
              >
                <circle
                  cx="12"
                  cy="12"
                  r="1.2"
                  fill={isDark ? "rgba(255,255,255,0.09)" : "rgba(0,0,0,0.10)"}
                />
              </pattern>
            </defs>
            <rect width="100%" height="100%" fill="url(#dot-matrix-pattern)" />
          </svg>
          {/* Center glow highlight */}
          <div
            className="absolute top-1/4 left-1/3 w-[500px] h-[500px] rounded-full blur-[140px]"
            style={{
              backgroundColor: primaryColor,
              opacity: isDark ? 0.11 : 0.15,
            }}
          />
        </div>
      )}

      {/* 4. Warm Parchment & Paper Texture */}
      {ambiance === "parchment" && (
        <div className="absolute inset-0 w-full h-full">
          {/* Warm background tint */}
          <div
            className={`absolute inset-0 ${
              isDark
                ? "bg-amber-950/10"
                : "bg-amber-50/50"
            }`}
          />
          {/* Subtle organic lined texture */}
          <svg className="w-full h-full opacity-60" xmlns="http://www.w3.org/2000/svg">
            <defs>
              <pattern
                id="parchment-lines"
                width="100"
                height="32"
                patternUnits="userSpaceOnUse"
              >
                <line
                  x1="0"
                  y1="31"
                  x2="100"
                  y2="31"
                  stroke={isDark ? "rgba(217,119,6,0.06)" : "rgba(180,83,9,0.08)"}
                  strokeWidth="0.8"
                  strokeDasharray="2 3"
                />
              </pattern>
            </defs>
            <rect width="100%" height="100%" fill="url(#parchment-lines)" />
          </svg>
          <div
            className={`absolute top-0 right-0 w-[600px] h-[600px] rounded-full blur-[120px] ${
              isDark ? "bg-amber-700/8" : "bg-amber-200/30"
            }`}
          />
        </div>
      )}

      {/* 5. Cosmic Celestial Starfield */}
      {ambiance === "cosmic" && (
        <div className="absolute inset-0 w-full h-full">
          {/* Deep celestial gradient backdrop */}
          <div className="absolute inset-0 bg-radial from-indigo-950/20 via-transparent to-transparent" />
          
          {/* Subtle star points */}
          <svg className="w-full h-full" xmlns="http://www.w3.org/2000/svg">
            <defs>
              <pattern
                id="cosmic-stars"
                width="160"
                height="160"
                patternUnits="userSpaceOnUse"
              >
                <circle cx="20" cy="30" r="1" fill={isDark ? "rgba(255,255,255,0.4)" : "rgba(99,102,241,0.25)"} />
                <circle cx="90" cy="40" r="0.75" fill={isDark ? "rgba(255,255,255,0.25)" : "rgba(99,102,241,0.2)"} />
                <circle cx="140" cy="110" r="1.3" fill={isDark ? "rgba(167,139,250,0.5)" : "rgba(139,92,246,0.3)"} />
                <circle cx="50" cy="130" r="0.8" fill={isDark ? "rgba(255,255,255,0.3)" : "rgba(99,102,241,0.2)"} />
                <circle cx="110" cy="145" r="0.6" fill={isDark ? "rgba(255,255,255,0.2)" : "rgba(99,102,241,0.15)"} />
              </pattern>
            </defs>
            <rect width="100%" height="100%" fill="url(#cosmic-stars)" />
          </svg>

          {/* Ethereal Nebula orbs */}
          <div
            className={`absolute top-1/4 right-1/4 w-[600px] h-[600px] rounded-full blur-[160px] ${
              isDark ? "bg-indigo-600/14" : "bg-indigo-400/15"
            } ${animated ? "animate-pulse" : ""}`}
            style={{ animationDuration: "16s" }}
          />
          <div
            className={`absolute -bottom-20 -left-20 w-[550px] h-[550px] rounded-full blur-[140px] ${
              isDark ? "bg-violet-700/12" : "bg-purple-300/18"
            } ${animated ? "animate-pulse" : ""}`}
            style={{ animationDuration: "13s", animationDelay: "3s" }}
          />
        </div>
      )}

      {/* 6. Minimalist Slate */}
      {ambiance === "minimal" && (
        <div className="absolute inset-0 w-full h-full">
          {/* Pure clean ambient soft vignette */}
          <div className="absolute inset-0 bg-radial from-transparent via-transparent to-black/5 dark:to-black/15" />
        </div>
      )}
    </div>
  );
}
