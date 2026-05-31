/** @type {import('tailwindcss').Config} */

export default {
  darkMode: "class",
  content: ["./index.html", "./src/**/*.{js,ts,jsx,tsx}"],
  theme: {
    container: {
      center: true,
    },
    extend: {
      colors: {
        steel: {
          hot: '#ff4d00',
          warm: '#ff8c00',
          glow: '#ffcc44',
        },
        em: {
          primary: '#00d4ff',
          dim: '#0099cc',
          glow: '#66e5ff',
        },
        mold: {
          dark: '#060810',
          base: '#0a0e1a',
          card: '#111827',
          border: '#1e293b',
        },
      },
      fontFamily: {
        oxanium: ['Oxanium', 'monospace'],
        sans: ['Noto Sans SC', 'sans-serif'],
      },
    },
  },
  plugins: [],
};
