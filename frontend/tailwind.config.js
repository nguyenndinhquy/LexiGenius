/** @type {import('tailwindcss').Config} */
export default {
  corePlugins: {
    fontWeight: true,
  },
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      keyframes: {
        fadeIn: {
          '0%': { opacity: 0 },
          '100%': { opacity: 1 },
        },
        fadeInDown: {
          '0%': {
            opacity: 0,
            transform: 'translateY(-20px)',
          },
          '100%': {
            opacity: 1,
            transform: 'translateY(0)',
          },
        },
      },
      animation: {
        'fade-in': 'fadeIn 0.5s ease-out forwards',
        'fade-in-down': 'fadeInDown 0.6s ease-out forwards',
      },
      colors: {
        background: '#F8F7F4', // Soft off-white
        'primary-text': '#3D405B', // Muted dark blue
        'secondary-text': '#818494', // Light gray-blue
        accent: '#E07A5F', // Terracotta
        'accent-dark': '#B85C3A', // Darker Terracotta for hover
        neutral: '#F2E2D2', // Beige
      },
      fontFamily: {
        sans: ['Inter', 'ui-sans-serif', 'system-ui'],
      },
    },
  },
  plugins: [],
}