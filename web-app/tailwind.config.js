/** @type {import('tailwindcss').Config} */
module.exports = {
  darkMode: 'class',
  content: ['./src/**/*.{js,ts,jsx,tsx,mdx}'],
  theme: {
    extend: {
      colors: {
        primary: 'rgb(var(--gd-primary-rgb, 79 70 229) / <alpha-value>)',
        accent: 'rgb(var(--gd-accent-rgb, 16 185 129) / <alpha-value>)',
        navbg: 'rgb(var(--gd-sidebar-rgb, 9 9 11) / <alpha-value>)',
      },
      fontFamily: {
        sans: ['Inter', 'ui-sans-serif', 'system-ui', '-apple-system', 'Segoe UI', 'Roboto', 'sans-serif'],
      },
    },
  },
  plugins: [],
};
