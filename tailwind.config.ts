import type { Config } from "tailwindcss";

const config: Config = {
  content: [
    "./src/pages/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/components/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/app/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      colors: {
        navy: {
          950: "#050b16",
          900: "#081226",
          850: "#0c1830",
          800: "#101f3d",
          700: "#172b52",
          600: "#203969",
        },
        cyan: {
          400: "#22d3ee",
          500: "#06b6d4",
        },
        teal: {
          400: "#2dd4bf",
          500: "#14b8a6",
        },
        emergency: {
          400: "#fb923c",
          500: "#f97316",
          600: "#ea580c",
        },
      },
      fontFamily: {
        sans: ["Inter", "Segoe UI", "system-ui", "-apple-system", "sans-serif"],
        mono: ["JetBrains Mono", "ui-monospace", "SFMono-Regular", "Consolas", "monospace"],
      },
      boxShadow: {
        panel: "0 10px 30px -10px rgba(2, 8, 23, 0.7)",
        glow: "0 0 24px -6px rgba(34, 211, 238, 0.2)",
      },
    },
  },
  plugins: [],
};

export default config;
