import type { Config } from "tailwindcss";
import animate from "tailwindcss-animate";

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
      transitionDuration: {
        DEFAULT: "var(--motion-fast)",
        fast: "var(--motion-fast)",
        base: "var(--motion-base)",
        slow: "var(--motion-slow)",
      },
      transitionTimingFunction: {
        DEFAULT: "var(--motion-ease-out)",
        "out-soft": "var(--motion-ease-out)",
        pop: "var(--motion-ease-pop)",
      },
      keyframes: {
        "fade-up": {
          from: { opacity: "0", transform: "translateY(8px)" },
          to: { opacity: "1", transform: "none" },
        },
        "page-enter": {
          from: { opacity: "0", transform: "translateY(6px)" },
          to: { opacity: "1", transform: "none" },
        },
        "row-in": {
          from: { opacity: "0", transform: "translateY(4px)" },
          to: { opacity: "1", transform: "none" },
        },
        pop: {
          from: { transform: "scale(1.12)" },
          to: { transform: "none" },
        },
        "scale-in": {
          from: { opacity: "0", transform: "scale(0.96)" },
          to: { opacity: "1", transform: "none" },
        },
        "fade-in": {
          from: { opacity: "0" },
          to: { opacity: "1" },
        },
        "slide-in-right": {
          from: { transform: "translateX(100%)" },
          to: { transform: "none" },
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
          to: { opacity: "1", transform: "none" },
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
          to:   { opacity: "1", transform: "none" },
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
        "fade-up": "fade-up 0.3s ease-out backwards",
        "page-enter": "page-enter 220ms var(--motion-ease-out) backwards",
        "row-in": "row-in var(--motion-base) var(--motion-ease-out) backwards",
        pop: "pop var(--motion-base) var(--motion-ease-pop) backwards",
        "scale-in": "scale-in var(--motion-base) var(--motion-ease-out) backwards",
        "fade-in": "fade-in var(--motion-base) ease-out backwards",
        "slide-in-right": "slide-in-right 220ms var(--motion-ease-out) backwards",
        "live-pulse": "live-pulse 1.8s ease-in-out infinite",
        "pulse-warn": "pulse-warn 0.8s ease-in-out infinite",
        "join-flash": "join-flash 0.6s ease-out",
        "score-flash": "score-flash 0.5s ease-out",
        "slide-in": "slide-in 0.2s ease-out backwards",
        shake: "shake 0.4s ease-out",
        "move-flash": "move-flash 0.35s ease-out",
        "slide-up":    "slide-up 0.22s cubic-bezier(0.32, 0.72, 0, 1)",
        "arrival-glow": "arrival-glow 0.7s ease-out",
        "remove-flash": "remove-flash 0.22s ease-out forwards",
      },
    },
  },
  plugins: [animate],
} satisfies Config;
