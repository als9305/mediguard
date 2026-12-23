/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  darkMode: 'class',
  theme: {
    extend: {
      colors: {
        health: {
          50: '#f0fdfa',
          100: '#ccfbf1',
          200: '#99f6e4',
          300: '#5eead4',
          400: '#2dd4bf',
          500: '#14b8a6',
          600: '#0d9488',
          700: '#0f766e',
          800: '#115e59',
          900: '#134e4a',
        },
        senior: {
          bg: '#f8fafc',
          card: '#ffffff',
          primary: '#0f766e',
          accent: '#1e3a8a',
          warning: '#b45309',
          danger: '#b91c1c',
          text: '#0f172a',
        }
      },
      fontSize: {
        'senior-sm': ['1.125rem', { lineHeight: '1.75rem' }],
        'senior-base': ['1.375rem', { lineHeight: '2rem' }],
        'senior-lg': ['1.625rem', { lineHeight: '2.25rem' }],
        'senior-xl': ['2rem', { lineHeight: '2.5rem' }],
        'senior-2xl': ['2.5rem', { lineHeight: '3rem' }],
        'senior-3xl': ['3.25rem', { lineHeight: '3.75rem' }],
      }
    },
  },
  plugins: [],
}
