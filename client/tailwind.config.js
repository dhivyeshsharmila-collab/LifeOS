/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        bg: '#08090C', bg2: '#101217', raised: '#171A21',
        ink: '#F8FAFC', mute: '#94A3B8', silver: '#CBD5E1',
        accent: '#A78BFA', ok: '#34D399', warn: '#FBBF24', bad: '#F87171',
      },
      fontFamily: { sans: ['Inter', 'Noto Sans Tamil', 'system-ui', '-apple-system', 'Segoe UI', 'sans-serif'] },
    },
  },
  plugins: [],
};
