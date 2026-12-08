/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        brand: { DEFAULT: "#d61f26", dark: "#a8161c", soft: "#fdecec" },
        ink: { DEFAULT: "#111111", 2: "#1c1c1e", 3: "#2a2a2d" },
      },
      fontFamily: { sans: ["Inter", "system-ui", "sans-serif"] },
    },
  },
  plugins: [],
};
