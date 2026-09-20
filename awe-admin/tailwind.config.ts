import type { Config } from "tailwindcss";

// The `awe` palette mirrors lib/theme.dart so the story preview shows what a
// reader will actually see. Everything else uses neutral admin chrome.
export default {
  content: ["./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        awe: {
          bg: "#F6F1E9",
          text: "#211D18",
          body: "#33302A",
          muted: "#8C8576",
          slate: "#1D4257",
          teal: "#2F6F8F",
          terracotta: "#C67D4A",
          gold: "#A9761F",
        },
      },
      fontFamily: {
        serif: ['"DM Serif Display"', "Georgia", "serif"],
        body: ['"Source Sans 3"', "system-ui", "sans-serif"],
        mono: ['"IBM Plex Mono"', "ui-monospace", "monospace"],
      },
    },
  },
  plugins: [],
} satisfies Config;
