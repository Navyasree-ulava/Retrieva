/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        background: "#080c12",
        surface: "#0f1722",
        border: "#334155",
        accent: "#38bdf8",
      },
    },
  },
  plugins: [],
};
