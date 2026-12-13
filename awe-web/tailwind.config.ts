import type { Config } from "tailwindcss";

// The reader app's palette (awe-app/lib/theme.dart), named by role rather
// than by hue so the intent survives a future palette change.
export default {
  content: ["./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      spacing: { "4.5": "1.125rem" },
      colors: {
        parchment: "#F6F1E9",   // page background
        surface: "#ECE3D4",
        ink: "#211D18",         // primary text
        body: "#33302A",        // story body
        secondary: "#8C8576",
        // textSecondary measures 3.26:1 on parchment, under the 4.5:1 floor
        // for small text, so small labels use these darker tans instead.
        muted: "#6F6252",
        label: "#77694F",
        rule: "#E6DCCB",
        line: "#ECE3D4",
        divider: "#E7DFD0",
        chip: "#E2D8C6",
        slate: "#1D4257",
        "slate-tint": "#E9F1F4",
        teal: "#2F6F8F",
        gold: "#A9761F",
        sacred: "#D4A853",
        terracotta: "#C67D4A",
        moss: "#2D4230",
        umber: "#4A3525",
        sage: "#6F8C6A",
        coral: "#FF6B4A",       // fills only, never text
        deepcoral: "#B8391B",   // coral as text
        night: "#091B26",       // the Atlas globe's sky
        "night-glass": "#0C1E28",
        "ice-blue": "#9FC4D8",
        "halo-blue": "#BFE0F0",
        error: "#BA1A1A",
      },
      fontFamily: {
        display: ["var(--font-display)", "var(--font-condensed)", "Impact", "sans-serif"],
        condensed: ["var(--font-condensed)", "var(--font-display)", "Impact", "sans-serif"],
        serif: ["var(--font-serif)", "Georgia", "serif"],
        dmserif: ["var(--font-dmserif)", "Georgia", "serif"],
        sans: ["var(--font-sans)", "system-ui", "sans-serif"],
        mono: ["var(--font-mono)", "ui-monospace", "monospace"],
        jbmono: ["var(--font-jbmono)", "ui-monospace", "monospace"],
      },
      animation: {
        fadeUp: "fadeUp .55s ease both",
        sheetUp: "sheetUp .28s cubic-bezier(.2,.7,.2,1) both",
        veil: "veil .2s ease both",
        spin: "spin .9s linear infinite",
        float: "float 2.25s ease-in-out infinite alternate",
        nudge: "nudge .9s ease-in-out infinite alternate",
        dot: "dot 1.3s ease-in-out infinite",
        bounce1: "bounce1 .4s ease-in-out",
      },
      keyframes: {
        slideIn: { from: { transform: "translateX(40px)", opacity: "0" }, to: { transform: "none", opacity: "1" } },
        fadeUp: { from: { opacity: "0", transform: "translateY(18px)" }, to: { opacity: "1", transform: "none" } },
        sheetUp: { from: { transform: "translateY(24px)", opacity: "0" }, to: { transform: "none", opacity: "1" } },
        veil: { from: { opacity: "0" }, to: { opacity: "1" } },
        float: { from: { transform: "translateY(0)" }, to: { transform: "translateY(-10px)" } },
        nudge: { from: { transform: "translateY(0) rotate(-45deg)" }, to: { transform: "translateY(5px) rotate(-45deg)" } },
        dot: { "0%,100%": { opacity: ".25", transform: "scale(.85)" }, "40%": { opacity: "1", transform: "scale(1)" } },
        bounce1: { "0%,100%": { transform: "scale(1)" }, "50%": { transform: "scale(1.3)" } },
      },
    },
  },
  plugins: [],
} satisfies Config;
