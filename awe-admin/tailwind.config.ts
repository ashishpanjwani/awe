import type { Config } from "tailwindcss";

// Tokens lifted from the design mockup. Named by role rather than by hue so
// the intent survives a future palette change.
export default {
  content: ["./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      // Tailwind's default scale jumps 3.5 -> 4, so px-4.5 silently rendered
      // nothing. 18px is a real step in this design; declare it.
      spacing: { "4.5": "1.125rem" },
      colors: {
        parchment: "#EDE7DC",   // app background
        shell: "#14252E",       // sidebar
        ink: "#211D18",         // primary text
        body: "#33302A",        // story body
        muted: "#6E6146",       // secondary text, mono labels
        line: "#E0D6C4",        // card borders
        cream: "#FBF8F1",       // inset panels
        cream2: "#FDFBF6",      // modal surface
        slate: "#1D4257",       // primary action
        teal: "#2F6F8F",
        gold: "#A9761F",        // attention, below-threshold
        tick: "#DED3C0",        // spent runway day
        rule: "#E7DECC",
        rule2: "#EAE1CF",
        rule3: "#EFE7D8",
        ok: "#3F7A55",
        okbg: "#E6F0E8",
        okink: "#2E6340",
        bad: "#A34C4C",
        badbg: "#FBEDED",
        badline: "#F0D5D5",
        badink: "#7D4A4A",
        pill: "#EFEAE0",
        pillink: "#6B6250",
        spark: "#E9F1F4",
        sparkink: "#2C3A42",
        blank: "#F0E9DA",       // empty image placeholder
        blankline: "#C9BCA5",
        sand: "#8A6A22",
      },
      fontFamily: {
        serif: ['"DM Serif Display"', "Georgia", "serif"],
        sans: ['"Source Sans 3"', "system-ui", "sans-serif"],
        mono: ['"IBM Plex Mono"', "ui-monospace", "monospace"],
      },
      animation: {
        fadeUp: "fadeUp .3s ease both",
        sheetUp: "sheetUp .25s ease",
        veil: "veil .2s ease",
        spin: "spin 1.1s linear infinite",
        pulse: "pulse 1.6s ease-in-out infinite",
      },
      keyframes: {
        fadeUp: { from: { opacity: "0", transform: "translateY(10px)" }, to: { opacity: "1", transform: "none" } },
        sheetUp: { from: { transform: "translateY(12px)", opacity: "0" }, to: { transform: "none", opacity: "1" } },
        veil: { from: { opacity: "0" }, to: { opacity: "1" } },
        pulse: { "0%,100%": { opacity: ".45" }, "50%": { opacity: "1" } },
      },
    },
  },
  plugins: [],
} satisfies Config;
