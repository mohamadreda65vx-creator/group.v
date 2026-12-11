import type { Config } from "tailwindcss";

const config: Config = {
  content: [
    "./app/**/*.{js,ts,jsx,tsx,mdx}",
    "./components/**/*.{js,ts,jsx,tsx,mdx}",
    "./lib/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      colors: {
        canvas: "#0B0B0D",
        panel: {
          DEFAULT: "#111115",
          raised: "#16161C",
          soft: "#1B1B22",
        },
        line: {
          DEFAULT: "rgba(255, 255, 255, 0.07)",
          strong: "rgba(255, 255, 255, 0.12)",
        },
        brand: {
          100: "#EDE9FE",
          200: "#DDD6FE",
          300: "#C4B5FD",
          400: "#A78BFA",
          500: "#8B5CF6",
          600: "#7C3AED",
          700: "#6D28D9",
        },
        accent: {
          pink: "#EC4899",
          magenta: "#E935A9",
        },
      },
      fontFamily: {
        sans: [
          "Inter",
          "Segoe UI Variable",
          "Segoe UI",
          "system-ui",
          "-apple-system",
          "sans-serif",
        ],
        arabic: [
          "Segoe UI",
          "Tahoma",
          "Noto Sans Arabic",
          "system-ui",
          "sans-serif",
        ],
      },
      backgroundImage: {
        "brand-gradient":
          "linear-gradient(120deg, #7C3AED 0%, #A855F7 46%, #E935A9 100%)",
        "brand-gradient-soft":
          "linear-gradient(120deg, rgba(124,58,237,0.22) 0%, rgba(233,53,169,0.14) 100%)",
        "panel-sheen":
          "linear-gradient(160deg, rgba(255,255,255,0.045) 0%, rgba(255,255,255,0) 42%)",
      },
      boxShadow: {
        card: "0 18px 45px -28px rgba(0, 0, 0, 0.9)",
        glow: "0 0 40px -14px rgba(168, 85, 247, 0.55)",
        "glow-pink": "0 0 40px -14px rgba(233, 53, 169, 0.45)",
      },
      keyframes: {
        "fade-in": {
          from: { opacity: "0" },
          to: { opacity: "1" },
        },
        "slide-up": {
          from: { opacity: "0", transform: "translateY(8px)" },
          to: { opacity: "1", transform: "translateY(0)" },
        },
        "slide-in-start": {
          from: { opacity: "0", transform: "translateX(-16px)" },
          to: { opacity: "1", transform: "translateX(0)" },
        },
        shimmer: {
          "0%": { backgroundPosition: "200% 0" },
          "100%": { backgroundPosition: "-200% 0" },
        },
      },
      animation: {
        "fade-in": "fade-in 180ms ease-out",
        "slide-up": "slide-up 220ms ease-out",
        "slide-in-start": "slide-in-start 220ms ease-out",
      },
    },
  },
  plugins: [],
};

export default config;
