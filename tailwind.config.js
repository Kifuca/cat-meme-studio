/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        studio: {
          bg: 'var(--studio-bg)',
          panel: 'var(--studio-panel)',
          surface: 'var(--studio-surface)',
          muted: 'var(--studio-muted)',
          border: 'var(--studio-border)',
          ink: 'var(--studio-ink)',
          subink: 'var(--studio-subink)',
          accent: 'var(--studio-accent)',
          accentHover: 'var(--studio-accent-hover)',
          pop: 'var(--studio-pop)',
          sky: 'var(--studio-sky)',
          mint: 'var(--studio-mint)',
          rose: 'var(--studio-rose)',
        },
      },
      boxShadow: {
        comic: '3px 3px 0px var(--studio-shadow)',
        'comic-sm': '2px 2px 0px var(--studio-shadow)',
        'comic-lg': '5px 5px 0px var(--studio-shadow)',
      },
    },
  },
  plugins: [],
};
