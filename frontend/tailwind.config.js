/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  darkMode: 'class',
  theme: {
    extend: {
      colors: {
        // Cheque-ink green-black ground, stepping up in the same hue
        canvas: {
          base: '#0B110F',
          surface: '#111916',
          raised: '#18221E',
          overlay: '#1F2B26',
          // Committed shell colour: cheque-green header, rail and kiosk banner
          shell: '#0F261E',
          'shell-raised': '#16322A',
        },
        border: {
          subtle: '#1A2420',
          DEFAULT: '#26332D',
          muted: '#35453D',
          strong: '#4A5C53',
          shell: '#1E3D32',
        },
        // Security-paper white text
        fg: {
          DEFAULT: '#ECE8DE',
          muted: '#A7B0A9',
          subtle: '#86918A',
        },
        // Foil gold: primary actions and current selection only
        accent: {
          DEFAULT: '#D9B65E',
          hover: '#E6C676',
          fg: '#16120A',
          subtle: 'rgba(217, 182, 94, 0.14)',
          muted: 'rgba(217, 182, 94, 0.08)',
        },
        // State colours: only where they carry meaning
        status: {
          info: '#8DB4EA',
          'info-tint': 'rgba(141, 180, 234, 0.12)',
          success: '#64C08F',
          'success-tint': 'rgba(100, 192, 143, 0.12)',
          warning: '#E59446',
          'warning-tint': 'rgba(229, 148, 70, 0.12)',
          danger: '#EF7565',
          'danger-tint': 'rgba(239, 117, 101, 0.12)',
        },
      },
      fontFamily: {
        sans: ['"Public Sans"', 'system-ui', '-apple-system', 'Segoe UI', 'Roboto', 'sans-serif'],
        mono: ['"Spline Sans Mono"', 'ui-monospace', 'SFMono-Regular', 'Menlo', 'Consolas', 'monospace'],
      },
      fontSize: {
        // Fixed rem scale, ratio ~1.2
        '2xs': ['0.6875rem', { lineHeight: '1rem' }],
        xs: ['0.75rem', { lineHeight: '1.125rem' }],
        sm: ['0.875rem', { lineHeight: '1.375rem' }],
        base: ['1rem', { lineHeight: '1.5rem' }],
        lg: ['1.125rem', { lineHeight: '1.625rem' }],
        xl: ['1.375rem', { lineHeight: '1.875rem' }],
        '2xl': ['1.75rem', { lineHeight: '2.125rem' }],
        '3xl': ['2.25rem', { lineHeight: '2.5rem' }],
        '4xl': ['3rem', { lineHeight: '3.25rem' }],
      },
      borderRadius: {
        sm: '3px',
        DEFAULT: '6px',
        md: '6px',
        lg: '9px',
        xl: '12px',
      },
      boxShadow: {
        popover: '0 12px 32px -8px rgba(0, 0, 0, 0.6), 0 2px 6px rgba(0, 0, 0, 0.35)',
      },
      transitionTimingFunction: {
        out: 'cubic-bezier(0.23, 1, 0.32, 1)',
        'in-out': 'cubic-bezier(0.77, 0, 0.175, 1)',
      },
    },
  },
  plugins: [],
};
