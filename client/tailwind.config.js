/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        navy: { 950: '#060c1a', 900: '#0a1428', 850: '#0e1a33', 800: '#13213f', 700: '#1b2d52', 600: '#26406f', 500: '#3a5a92' },
        gold: { 300: '#f7dc8a', 400: '#f2c94c', 500: '#d4a72c', 600: '#b0861b' },
        ink: { 100: '#eef2fa', 300: '#b9c4dc', 400: '#8d9bbb', 500: '#66769a' },
      },
      fontFamily: {
        sans: ['Inter', 'system-ui', 'sans-serif'],
        display: ['Outfit', 'Inter', 'system-ui', 'sans-serif'],
      },
      boxShadow: { card: '0 1px 0 rgba(255,255,255,0.04) inset, 0 10px 30px -12px rgba(0,0,0,0.6)', glow: '0 0 0 1px rgba(242,201,76,.35), 0 8px 30px -8px rgba(242,201,76,.35)' },
    },
  },
  plugins: [],
};
