/** @type {import('tailwindcss').Config} */
module.exports = {
  content: ['./app/**/*.{js,jsx,ts,tsx}', './src/**/*.{js,jsx,ts,tsx}'],
  presets: [require('nativewind/preset')],
  theme: {
    extend: {
      colors: {
        background: 'hsl(0, 0%, 100%)',
        foreground: 'hsl(222, 47%, 11%)',
        card: { DEFAULT: 'hsl(0, 0%, 100%)', foreground: 'hsl(222, 47%, 11%)' },
        primary: { DEFAULT: 'hsl(225, 73%, 47%)', foreground: 'hsl(0, 0%, 100%)' },
        secondary: { DEFAULT: 'hsl(214, 32%, 91%)', foreground: 'hsl(222, 47%, 11%)' },
        muted: { DEFAULT: 'hsl(220, 14%, 96%)', foreground: 'hsl(215, 16%, 47%)' },
        accent: { DEFAULT: 'hsl(214, 100%, 94%)', foreground: 'hsl(222, 47%, 11%)' },
        destructive: { DEFAULT: 'hsl(0, 72%, 51%)', foreground: 'hsl(0, 0%, 100%)' },
        border: 'hsl(214, 32%, 91%)',
        input: 'hsl(214, 32%, 91%)',
        ring: 'hsl(225, 73%, 47%)',
      },
    },
  },
  plugins: [],
}
