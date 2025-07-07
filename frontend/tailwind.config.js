/** @type {import('tailwindcss').Config} */
module.exports = {
  content: [
    "./src/**/*.{js,jsx,ts,tsx}",
    "./public/index.html"
  ],
  theme: {
    extend: {
      colors: {
        'primary': '#6366F1', // Example: Indigo 500
        'primary-dark': '#4F46E5', // Example: Indigo 600
        'secondary': '#EC4899', // Example: Pink 500
        'accent': '#10B981', // Example: Emerald 500
        'accent-dark': '#059669', // Example: Emerald 600
        'surface': '#FFFFFF', // White
        'border': '#E5E7EB', // Gray 200
        'primary-text': '#1F2937', // Gray 800
        'secondary-text': '#6B7280', // Gray 500
        'neutral-lighter': '#F9FAFB', // Gray 50
        'neutral-light': '#F3F4F6', // Gray 100
        'danger': '#EF4444', // Red 500
      }
    },
  },
  plugins: [],
}