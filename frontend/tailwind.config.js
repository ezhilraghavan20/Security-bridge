/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      colors: {
        base: {
          950: '#0a0e14',
          900: '#0f1520',
          800: '#161d2b',
          700: '#212a3b',
          600: '#2c374a',
        },
        signal: {
          low: '#4b9bd6',
          medium: '#d6a94b',
          high: '#d67a4b',
          critical: '#d64b5c',
        },
        bridge: {
          alpha: '#4bb2d6',
          bravo: '#9b7fd6',
        },
        mint: '#4bd6a0',
      },
      fontFamily: {
        display: ['"IBM Plex Mono"', 'ui-monospace', 'monospace'],
        sans: ['"Inter"', 'system-ui', 'sans-serif'],
      },
    },
  },
  plugins: [],
};
