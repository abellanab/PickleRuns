import type { Config } from "tailwindcss";

export default {
  content: [
    "./src/app/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/components/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      screens: {
        "3xl": "1920px",
      },
      colors: {
        // BallRuns Design Tokens
        bg: "#16181a",
        "bg-raised": "#1c1f22",
        "bg-surface": "#23272a",
        "bg-hover": "#2b3034",

        accent: "rgb(var(--accent-rgb) / <alpha-value>)",
        "accent-dim": "var(--accent-dim)",
        "accent-glow": "var(--accent-glow)",

        "text-primary": "#d4d8db",
        "text-secondary": "#9ba1a6",
        "text-muted": "#666c71",

        border: "#33383c",
        "border-accent": "var(--border-accent)",

        // Team colors
        "team-a": "#ffffff",
        "team-b": "#ffffff",

        // Utility
        warning: "#ff6b35",
        danger: "#ff4040",
        "danger-light": "rgba(255, 64, 64, 0.08)",
        success: "#4ade80",
        "success-glow": "rgba(74, 222, 128, 0.10)",
        "success-border": "rgba(74, 222, 128, 0.35)",
      },
      fontFamily: {
        display: ["var(--font-barlow-condensed)", "Barlow Condensed", "sans-serif"],
        body: ["var(--font-barlow)", "Barlow", "sans-serif"],
      },
      fontSize: {
        "display-sm": ["11px", { lineHeight: "1", letterSpacing: "0.14em" }],
        "display-md": ["12px", { lineHeight: "1", letterSpacing: "0.14em" }],
        "display-lg": ["14px", { lineHeight: "1", letterSpacing: "0.1em" }],
        "display-xl": ["16px", { lineHeight: "1", letterSpacing: "0.1em" }],
        "display-2xl": ["20px", { lineHeight: "1", letterSpacing: "0.02em" }],
        "display-3xl": ["38px", { lineHeight: "1", letterSpacing: "0.02em" }],
        "display-4xl": ["52px", { lineHeight: "0.9", letterSpacing: "-0.01em" }],
      },
      borderRadius: {
        sm: "6px",
        md: "10px",
        lg: "16px",
      },
      height: {
        "13": "3.25rem",
        "toggle": "26px",
        "toggle-knob": "18px",
      },
      width: {
        "toggle": "44px",
        "toggle-knob": "18px",
      },
      translate: {
        "toggle-on": "18px",
      },
      keyframes: {
        "fade-up": {
          from: { opacity: "0", transform: "translateY(8px)" },
          to: { opacity: "1", transform: "translateY(0)" },
        },
        "live-pulse": {
          "0%, 100%": { opacity: "1", transform: "scale(1)" },
          "50%": { opacity: "0.4", transform: "scale(0.7)" },
        },
        "pulse-warn": {
          "0%, 100%": { opacity: "1" },
          "50%": { opacity: "0.5" },
        },
        "join-flash": {
          "0%": { borderColor: "#c6ff1a", background: "rgba(198, 255, 26, 0.1)" },
          "100%": { borderColor: "#33383c", background: "#23272a" },
        },
        "score-flash": {
          "0%": { background: "rgba(198, 255, 26, 0.25)" },
          "100%": { background: "#23272a" },
        },
        "slide-in": {
          from: { opacity: "0", transform: "translateY(-6px)" },
          to: { opacity: "1", transform: "translateY(0)" },
        },
        shake: {
          "0%, 100%": { transform: "translateX(0)" },
          "20%": { transform: "translateX(-6px)" },
          "40%": { transform: "translateX(6px)" },
          "60%": { transform: "translateX(-4px)" },
          "80%": { transform: "translateX(4px)" },
        },
        "move-flash": {
          "0%": { background: "rgba(198, 255, 26, 0.2)", borderColor: "#c6ff1a" },
          "100%": { background: "#23272a", borderColor: "#33383c" },
        },
        "slide-up": {
          from: { opacity: "0", transform: "translateY(24px)" },
          to:   { opacity: "1", transform: "translateY(0)" },
        },
        "arrival-glow": {
          "0%":   { background: "rgba(198, 255, 26, 0.30)", borderColor: "#c6ff1a", transform: "scale(1.03)" },
          "45%":  { background: "rgba(198, 255, 26, 0.10)", borderColor: "rgba(198, 255, 26, 0.65)", transform: "scale(1.0)" },
          "100%": { background: "#23272a", borderColor: "#33383c", transform: "scale(1.0)" },
        },
        "remove-flash": {
          "0%":   { background: "rgba(255, 64, 64, 0.18)", borderColor: "rgba(255, 64, 64, 0.75)", opacity: "1" },
          "70%":  { background: "rgba(255, 64, 64, 0.12)", borderColor: "rgba(255, 64, 64, 0.5)",  opacity: "0.7" },
          "100%": { background: "rgba(255, 64, 64, 0.0)",  borderColor: "rgba(255, 64, 64, 0.0)",  opacity: "0" },
        },
      },
      animation: {
        "fade-up": "fade-up 0.3s ease-out both",
        "live-pulse": "live-pulse 1.8s ease-in-out infinite",
        "pulse-warn": "pulse-warn 0.8s ease-in-out infinite",
        "join-flash": "join-flash 0.6s ease-out",
        "score-flash": "score-flash 0.5s ease-out",
        "slide-in": "slide-in 0.2s ease-out",
        shake: "shake 0.4s ease-out",
        "move-flash": "move-flash 0.35s ease-out",
        "slide-up":    "slide-up 0.22s ease-out",
        "arrival-glow": "arrival-glow 0.7s ease-out",
        "remove-flash": "remove-flash 0.22s ease-out forwards",
      },
    },
  },
  plugins: [],
} satisfies Config;
