/** @type {import('tailwindcss').Config} */
module.exports = {
  darkMode: ['class'],
  // Only apply `hover:` styles on devices that actually support hover (desktop),
  // so touch/mobile doesn't get stuck in a hover state after tapping.
  future: {
    hoverOnlyWhenSupported: true,
  },
  safelist: [],
  content: [
    './src/app/**/*.{js,ts,jsx,tsx,mdx}',
    './src/components/**/*.{js,ts,jsx,tsx,mdx}',
    './src/pages/**/*.{js,ts,jsx,tsx,mdx}',
    './src/lib/**/*.{js,ts,jsx,tsx,mdx}',
    './src/hooks/**/*.{js,ts,jsx,tsx,mdx}',
  ],
  theme: {
    extend: {
      screens: {
        narrow: { raw: '(max-width: 380px)' },
        // Wide enough for a label + reward tiles + two buttons on one row.
        roomy: { raw: '(min-width: 460px)' },
        short: { raw: '(max-width: 767px) and (max-height: 700px)' },
        'short-screen': { raw: '(max-height: 800px)' },
        'roomy-screen': { raw: '(min-height: 700px)' },
        'tall-screen': { raw: '(min-height: 1000px)' },
        framed: { raw: '(min-width: 768px) and (min-height: 540px)' },
      },
      fontFamily: {
        // Heebo follows Poppins so Hebrew text (which Poppins lacks) renders in
        // Heebo while Latin stays Poppins.
        sans: [
          'var(--font-sans)',
          'var(--font-hebrew)',
          'ui-sans-serif',
          'system-ui',
          'sans-serif',
        ],
        display: ['var(--font-display)', 'cursive'],
      },
      borderRadius: {
        lg: 'var(--radius)',
        md: 'calc(var(--radius) - 2px)',
        sm: 'calc(var(--radius) - 4px)',
      },
      /* 🔹 animation support ↓↓↓ */
      /* ─── animations used by the logo ─── */
      keyframes: {
        float: {
          '0%,100%': { transform: 'translateY(0)' },
          '50%': { transform: 'translateY(-4px)' },
        },
        'logo-line': {
          '0%': { transform: 'translateX(-100%)' },
          '60%': { transform: 'translateX(100%)' },
          '100%': { transform: 'translateX(100%)' },
        },
        shimmer: {
          '0%': { backgroundPosition: '200% 0' },
          '100%': { backgroundPosition: '-200% 0' },
        },
        shine: {
          '0%': { transform: 'translateX(-140%) skewX(-18deg)' },
          '100%': { transform: 'translateX(260%) skewX(-18deg)' },
        },
        'quest-pulse': {
          '0%,100%': { transform: 'scale(1)' },
          '50%': { transform: 'scale(1.06)' },
        },
        'feed-pop': {
          '0%': { transform: 'scale(1)' },
          '35%': { transform: 'scale(1.07)' },
          '100%': { transform: 'scale(1)' },
        },
      },
      animation: {
        float: 'float 3s ease-in-out infinite',
        'logo-line': 'logo-line 3s ease-in-out infinite',
        shimmer: 'shimmer 2s linear infinite',
        shine: 'shine 1.35s ease-in-out infinite',
        'quest-pulse': 'quest-pulse 1.8s ease-in-out infinite',
        'feed-pop': 'feed-pop 0.6s cubic-bezier(0.34, 1.56, 0.64, 1)',
      },
      textColor: {
        // Keep muted labels and placeholders legible on dark surfaces. Lower
        // opacities are reserved for decoration and unavailable dates.
        // Backgrounds, borders and other non-text utilities keep their alpha.
        'muted-foreground': ({ opacityValue = '1' }) => {
          const alpha = Number(opacityValue) < 0.4
            ? opacityValue
            : `max(${opacityValue}, var(--muted-text-min, 0))`;
          return `hsl(var(--muted-foreground) / ${alpha})`;
        },
      },
      colors: {
        // every key here becomes a colour-utility name
        background: 'hsl(var(--background))',
        foreground: 'hsl(var(--foreground))',

        card: {
          DEFAULT: 'hsl(var(--card))',
          foreground: 'hsl(var(--card-foreground))',
        },
        popover: {
          DEFAULT: 'hsl(var(--popover))',
          foreground: 'hsl(var(--popover-foreground))',
        },

        primary: {
          DEFAULT: 'hsl(var(--primary))',
          foreground: 'hsl(var(--primary-foreground))',
        },
        secondary: {
          DEFAULT: 'hsl(var(--secondary))',
          foreground: 'hsl(var(--secondary-foreground))',
        },
        muted: {
          DEFAULT: 'hsl(var(--muted))',
          foreground: 'hsl(var(--muted-foreground))',
        },
        accent: {
          DEFAULT: 'hsl(var(--accent))',
          foreground: 'hsl(var(--accent-foreground))',
        },
        destructive: {
          DEFAULT: 'hsl(var(--destructive))',
          foreground: 'hsl(var(--destructive-foreground))',
        },

        /*  ← these two keys are the ones that make
              `border-border` and `ring-ring` utilities exist */
        border: 'hsl(var(--border))',
        input: 'hsl(var(--input))',
        ring: 'hsl(var(--ring))',

        chart: {
          1: 'hsl(var(--chart-1))',
          2: 'hsl(var(--chart-2))',
          3: 'hsl(var(--chart-3))',
          4: 'hsl(var(--chart-4))',
          5: 'hsl(var(--chart-5))',
        },
      },
    },
  },
  plugins: [require('tailwindcss-animate')],
};
