import type { Config } from 'tailwindcss';

export default {
  content: ['./app/**/*.{ts,tsx}', './components/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        brand: { DEFAULT: '#FF6B35', soft: '#FFF1EB', ring: '#FFD9C7' },
        ink: { DEFAULT: '#1A1A1A', 2: '#3F3F46', 3: '#71717A' },
        rule: '#E9E9EC',
        canvas: '#F2F2F3',
        hit: { DEFAULT: '#22C55E', soft: '#EAFBF1', tint: '#22C55E1F' },
        warn: { DEFAULT: '#F59E0B', soft: '#FEF3C7' },
        miss: { DEFAULT: '#EF4444', soft: '#FEE2E2' },
      },
      fontFamily: { sans: ['var(--font-sans)', 'system-ui', 'sans-serif'] },
      borderRadius: { card: '16px', panel: '14px' },
      boxShadow: {
        card: '0 1px 2px rgba(16,16,20,0.04), 0 8px 24px -12px rgba(16,16,20,0.10)',
      },
    },
  },
  plugins: [],
} satisfies Config;
