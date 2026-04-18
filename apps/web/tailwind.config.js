/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        surface: {
          DEFAULT: '#15171C',
          rail: '#1B1E26',
          card: '#1F2128',
        },
        accent: {
          DEFAULT: '#A0F3E0',
          dim: '#7dd3c0',
        },
      },
      fontFamily: {
        sans: ['Inter', 'ui-sans-serif', 'system-ui', 'sans-serif'],
      },
      borderRadius: {
        xl: '14px',
        '2xl': '16px',
      },
      boxShadow: {
        card: '0 1px 0 rgba(255,255,255,0.04), 0 18px 50px rgba(0,0,0,0.35)',
      },
    },
  },
  plugins: [],
};
