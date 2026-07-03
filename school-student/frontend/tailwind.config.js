/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        primary: {
          50: '#FFF3E8',
          100: '#FFE0C7',
          200: '#FFC594',
          300: '#FFA85E',
          400: '#FF8C42',
          500: '#FF8C42',
          600: '#E07830',
          700: '#C06528',
          800: '#9A5120',
          900: '#7A4019',
        },
        secondary: {
          50: '#E8F8EE',
          100: '#C8EFD4',
          200: '#9EE3B2',
          300: '#6ED58E',
          400: '#4ECB71',
          500: '#4ECB71',
          600: '#3DB05E',
          700: '#2E944B',
          800: '#22783A',
          900: '#1A602E',
        },
        danger: {
          DEFAULT: '#FF5E7D',
          50: '#FFE8EC',
          100: '#FFCED6',
        },
        surface: {
          page: '#FFF8F0',
          card: '#FFFFFF',
          'card-alt': '#FFF5EB',
        },
        text: {
          title: '#2D2D2D',
          body: '#555555',
          secondary: '#888888',
          placeholder: '#BBBBBB',
          white: '#FFFFFF',
        },
        border: {
          DEFAULT: '#F0E8E0',
          light: '#F5F0EB',
          divider: '#F0EBE5',
        },
      },
      fontFamily: {
        display: ["'Nunito'", "'PingFang SC'", "'Microsoft YaHei'", "sans-serif"],
        body: ["'PingFang SC'", "'Microsoft YaHei'", "sans-serif"],
      },
      fontSize: {
        'xs': ['12px', { lineHeight: '1.4' }],
        'sm': ['14px', { lineHeight: '1.4' }],
        'base': ['16px', { lineHeight: '1.5' }],
        'lg': ['18px', { lineHeight: '1.5' }],
        'xl': ['22px', { lineHeight: '1.4' }],
        '2xl': ['26px', { lineHeight: '1.3' }],
        '3xl': ['30px', { lineHeight: '1.3' }],
      },
      borderRadius: {
        'sm': '8px',
        'md': '12px',
        'lg': '18px',
        'xl': '28px',
        'full': '999px',
      },
      boxShadow: {
        'soft': '0 2px 6px rgba(255,140,66,0.10)',
        'medium': '0 4px 14px rgba(255,140,66,0.15)',
        'heavy': '0 8px 28px rgba(255,140,66,0.20)',
        'toast': '0 4px 20px rgba(255,140,66,0.30)',
      },
      spacing: {
        'page': '18px',
        'card': '18px',
        'gap': '14px',
      },
      animation: {
        'slide-in': 'slideIn 0.45s ease-out',
        'scale-press': 'scalePress 0.15s ease-out',
      },
      keyframes: {
        slideIn: {
          '0%': { transform: 'translateX(100%)', opacity: '0' },
          '100%': { transform: 'translateX(0)', opacity: '1' },
        },
        scalePress: {
          '0%': { transform: 'scale(1)' },
          '100%': { transform: 'scale(0.96)' },
        },
      },
    },
  },
  plugins: [],
}
