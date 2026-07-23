/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,jsx}", 
  ],
  theme: {
    extend: {
      borderRadius: { 'soft': '18px' },
      colors: {
        'soft-gray': '#F8F9FA',
        'accent-emerald': '#10B981',
        'danger-soft': '#ef4444',
        'warning-soft': '#f59e0b'
      },
      boxShadow: {
        'soft-glass': '0 8px 32px 0 rgba(31, 38, 135, 0.07)'
      }
    },
  },
  plugins: [],
}