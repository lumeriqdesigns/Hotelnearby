import forms from '@tailwindcss/forms';
import animate from 'tailwindcss-animate';
import type { Config } from 'tailwindcss';

const config: Config = {
  darkMode: ['class'],
  content: ['./app/**/*.{ts,tsx}', './components/**/*.{ts,tsx}', './lib/**/*.{ts,tsx}'],
  theme: {
    extend: {
      fontFamily: { display: ['var(--font-display)', 'sans-serif'], body: ['var(--font-body)', 'sans-serif'] },
      colors: {
        pine: '#0E3B35',
        lagoon: '#1F7A6D',
        saffron: '#E9B949',
        mist: '#E9F1EE',
        ink: '#0B1F1C',
      },
      borderRadius: { sm: '0.5rem', md: '0.875rem', lg: '1.25rem', xl: '1.75rem', '2xl': '2rem', '3xl': '2.5rem' },
    },
  },
  plugins: [forms, animate],
};

export default config;
