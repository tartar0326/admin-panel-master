/** @type {import('tailwindcss').Config} */
module.exports = {
  content: [
    "./src/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      colors: {
        primary: {
          DEFAULT: "#222222",
          50: "#f9f9f9",
          100: "#f0f0f0",
          200: "#e0e0e0",
          300: "#c0c0c0",
          400: "#888888",
          500: "#666666",
          600: "#444444",
          700: "#333333",
          800: "#2a2a2a",
          900: "#222222",
        },
        dark: "#222222",
        light: "#ffffff",
        accent: {
          DEFAULT: "#e0e0e0",
          light: "#f5f5f5",
          dark: "#c0c0c0",
        },
      },
    },
  },
  plugins: [],
};

