/** @type {import('tailwindcss').Config} */
module.exports = {
  content: ["./app/**/*.{js,jsx,ts,tsx}", "./components/**/*.{js,jsx,ts,tsx}"],
  presets: [require("nativewind/preset")],
  theme: {
    extend: {
      colors: {
        primary: "#0d7a5f",
        background: "#faf9f7",
        foreground: "#1a1a1a",
        muted: "#6b6b6b",
        border: "#e5e2dd",
        card: "#ffffff",
      },
    },
  },
  plugins: [],
};
