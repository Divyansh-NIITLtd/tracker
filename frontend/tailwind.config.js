/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        purple: {
          50: '#f6effa',
          100: '#ecdff5',
          200: '#dabeeb',
          300: '#c394de',
          400: '#a869cd',
          500: '#8f4ebd',
          600: '#743f95', // Brand purple
          700: '#5f337c',
          800: '#4d2865',
          900: '#3b1d4f',
          950: '#220e30',
        },
        navy: {
          50: '#f1f4f9',
          100: '#e2e8f2',
          200: '#c4d1e5',
          300: '#97b1d4',
          400: '#628bbb',
          500: '#416ea3',
          600: '#2f5485',
          700: '#27446c',
          800: '#223b5c',
          900: '#0b203e', // Brand Navy
          950: '#071529',
        },
      },
    },
  },
  plugins: [],
};
