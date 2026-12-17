/** @type {import('tailwindcss').Config} */
import animate from "tailwindcss-animate";

export default {
  darkMode: "class",
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      screens: {
        xs: "480px",
      },
      // The font stack lives in src/styles/fonts.css: change it there once.
      // mono also points at the same stack so every English label and number
      // on screen uses Aptos, whatever utility class the component uses.
      fontFamily: {
        sans: ['var(--app-font-sans)'],
        display: ['var(--app-font-sans)'],
        serif: ['var(--app-font-sans)'],
        mono: ['var(--app-font-sans)'],
        khmer: ['var(--app-font-khmer)'],
      },
      fontSize: {
        "page-title": ["var(--type-page-title-size)", { lineHeight: "var(--type-page-title-leading)", fontWeight: "var(--type-page-title-weight)" }],
        "section-title": ["var(--type-section-title-size)", { lineHeight: "var(--type-section-title-leading)", fontWeight: "var(--type-section-title-weight)" }],
        "card-title": ["var(--type-card-title-size)", { lineHeight: "var(--type-card-title-leading)", fontWeight: "var(--type-card-title-weight)" }],
        "table-header": ["var(--type-table-header-size)", { lineHeight: "var(--type-table-header-leading)", fontWeight: "var(--type-table-header-weight)" }],
        "table-cell": ["var(--type-table-cell-size)", { lineHeight: "var(--type-table-cell-leading)", fontWeight: "var(--type-table-cell-weight)" }],
        "form-label": ["var(--type-form-label-size)", { lineHeight: "var(--type-form-label-leading)", fontWeight: "var(--type-form-label-weight)" }],
        "input-text": ["var(--type-input-size)", { lineHeight: "var(--type-input-leading)", fontWeight: "var(--type-input-weight)" }],
        "nav-menu-item": ["var(--nav-menu-item-size)", { lineHeight: "20px", fontWeight: "var(--nav-menu-item-weight)" }],
        "nav-group-label": ["var(--nav-group-label-size)", { lineHeight: "16px", fontWeight: "var(--nav-group-label-weight)" }],
        "nav-tab": ["var(--nav-tab-size)", { lineHeight: "20px", fontWeight: "var(--nav-tab-weight)" }],
        "nav-breadcrumb": ["var(--nav-breadcrumb-size)", { lineHeight: "18px" }],
        helper: ["var(--type-helper-size)", { lineHeight: "var(--type-helper-leading)", fontWeight: "var(--type-helper-weight)" }],
      },
      colors: {
        border: "hsl(var(--border) / <alpha-value>)",
        input: "hsl(var(--input) / <alpha-value>)",
        ring: "hsl(var(--ring) / <alpha-value>)",
        background: "hsl(var(--background) / <alpha-value>)",
        foreground: "hsl(var(--foreground) / <alpha-value>)",
        primary: {
          DEFAULT: "hsl(var(--primary) / <alpha-value>)",
          foreground: "hsl(var(--primary-foreground) / <alpha-value>)",
        },
        secondary: {
          DEFAULT: "hsl(var(--secondary) / <alpha-value>)",
          foreground: "hsl(var(--secondary-foreground) / <alpha-value>)",
        },
        destructive: {
          DEFAULT: "hsl(var(--destructive) / <alpha-value>)",
          foreground: "hsl(var(--destructive-foreground) / <alpha-value>)",
        },
        success: {
          DEFAULT: "hsl(var(--success) / <alpha-value>)",
          foreground: "hsl(var(--success-foreground) / <alpha-value>)",
        },
        warning: {
          DEFAULT: "hsl(var(--warning) / <alpha-value>)",
          foreground: "hsl(var(--warning-foreground) / <alpha-value>)",
        },
        info: {
          DEFAULT: "hsl(var(--info) / <alpha-value>)",
          foreground: "hsl(var(--info-foreground) / <alpha-value>)",
        },
        muted: {
          DEFAULT: "hsl(var(--muted) / <alpha-value>)",
          foreground: "hsl(var(--muted-foreground) / <alpha-value>)",
        },
        accent: {
          DEFAULT: "hsl(var(--accent) / <alpha-value>)",
          foreground: "hsl(var(--accent-foreground) / <alpha-value>)",
        },
        popover: {
          DEFAULT: "hsl(var(--popover) / <alpha-value>)",
          foreground: "hsl(var(--popover-foreground) / <alpha-value>)",
        },
        card: {
          DEFAULT: "hsl(var(--card) / <alpha-value>)",
          foreground: "hsl(var(--card-foreground) / <alpha-value>)",
        },
      },
      borderRadius: {
        lg: "var(--radius)",
        md: "calc(var(--radius) - 2px)",
        sm: "calc(var(--radius) - 4px)",
      },
      keyframes: {
        coverSlideRight: {
          "0%": { transform: "translate3d(100%, 0, 0)", opacity: "0.9", boxShadow: "-25px 0 45px -5px rgba(0, 0, 0, 0.2)" },
          "100%": { transform: "translate3d(0, 0, 0)", opacity: "1", boxShadow: "none" },
        },
        coverSlideLeft: {
          "0%": { transform: "translate3d(-100%, 0, 0)", opacity: "0.9", boxShadow: "25px 0 45px -5px rgba(0, 0, 0, 0.2)" },
          "100%": { transform: "translate3d(0, 0, 0)", opacity: "1", boxShadow: "none" },
        },
        "accordion-down": {
          from: { height: "0" },
          to: { height: "var(--radix-accordion-content-height)" },
        },
        "accordion-up": {
          from: { height: "var(--radix-accordion-content-height)" },
          to: { height: "0" },
        },
      },
      animation: {
        "cover-slide-right": "coverSlideRight 0.5s cubic-bezier(0.22, 1, 0.36, 1) forwards",
        "cover-slide-left": "coverSlideLeft 0.5s cubic-bezier(0.22, 1, 0.36, 1) forwards",
        "accordion-down": "accordion-down 0.2s ease-out",
        "accordion-up": "accordion-up 0.2s ease-out",
      },
    },
  },
  plugins: [animate],
};
