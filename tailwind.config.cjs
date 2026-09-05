/** @type {import('tailwindcss').Config} */
module.exports = {
  content: ["./index.html", "./src/renderer/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        aether: {
          bg: "rgb(var(--aether-bg) / <alpha-value>)",
          panel: "rgb(var(--aether-panel) / <alpha-value>)",
          panelSoft: "rgb(var(--aether-panel-soft) / <alpha-value>)",
          text: "rgb(var(--aether-text) / <alpha-value>)",
          muted: "rgb(var(--aether-muted) / <alpha-value>)",
          purple: "rgb(var(--aether-purple) / <alpha-value>)",
          purpleDeep: "rgb(var(--aether-purple-deep) / <alpha-value>)",
          border: "rgb(var(--aether-border) / <alpha-value>)"
        }
      },
      boxShadow: {
        glow: "0 0 0 1px rgba(167,139,250,0.35), 0 0 28px rgba(139,92,246,0.20)"
      },
      fontFamily: {
        sans: ["'Space Grotesk'", "'Segoe UI'", "sans-serif"],
        mono: ["'JetBrains Mono'", "Consolas", "monospace"]
      },
      animation: {
        "dot-pulse": "dot-pulse 1.8s linear infinite",
        "dot-blink": "dot-blink 1.2s ease-in-out infinite",
        "timeline-fade-in": "timeline-fade-in 0.15s ease-out both",
        "timeline-fade-out": "timeline-fade-out 0.15s ease-out forwards",
      },
      keyframes: {
        "dot-pulse": {
          "0%, 5%": { opacity: "0.3" },
          "15%, 25%": { opacity: "1" },
          "65%, 100%": { opacity: "0.3" },
        },
        "dot-blink": {
          "0%, 100%": { opacity: "0.3" },
          "50%": { opacity: "1" },
        },
        "timeline-fade-in": {
          "0%": { opacity: "0" },
          "100%": { opacity: "1" },
        },
        "timeline-fade-out": {
          "0%": { opacity: "1" },
          "100%": { opacity: "0" },
        },
      }
    }
  },
  plugins: [require("@tailwindcss/typography")]
};