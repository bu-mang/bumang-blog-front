import type { Config } from "tailwindcss";
import { textRoles } from "./src/components/ui/textRoles";

const config: Config = {
  content: [
    "./src/pages/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/components/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/app/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  darkMode: ["class"], // 다크 모드를 class 기반으로 설정
  theme: {
    extend: {
      screens: {
        tbl: "900px", // 기존 브레이크포인트에 추가
      },
      fontFamily: {
        sans: ["Wanted Sans Variable", "Wanted Sans", "sans-serif"],
      },
      fontSize: {
        "2xs": "0.6875rem",
      },
      // DEFAULT만 덮어써서 text-primary-foreground 등의 버튼 문구는 유지한다.
      textColor: Object.fromEntries(
        Object.entries(textRoles).map(([role, token]) => [
          role,
          { DEFAULT: `hsl(var(--${token}))` },
        ]),
      ),
      borderRadius: {
        "3xs": "2px",
        lg: "var(--radius)",
        md: "calc(var(--radius) - 2px)",
        sm: "calc(var(--radius) - 4px)",
      },
      letterSpacing: {
        looser: "-0.02em",
        noSpacing: "0em",
      },
      spacing: {
        layout: "12px",
        header: "100px",
        "header-2": "88px",
        "header-margin": "40px",
      },
      colors: {
        // 원색은 globals.css의 --palette-*에 두고 UI에는 역할만 노출한다.
        ...Object.fromEntries(
          [
            "success",
            "success-foreground",
            "success-border",
            "warning",
            "warning-foreground",
            "error",
            "error-border",
            "highlight",
            "ready",
            "ready-foreground",
            "draft-foreground",
            "scrim",
            "on-scrim",
            "on-scrim-muted",
            "badge-overlay",
            "badge-draft",
            "badge-ready",
            "wordmark",
            "cursor",
            "cursor-ring",
            "grid-guide",
            "grid-column",
            "illustration-start",
            "illustration-end",
            "tag-foreground",
            "tag-interface",
            "tag-styling",
            "tag-state",
            "tag-data",
            "tag-network",
            "tag-tools",
            "tag-server",
            "tag-testing",
          ].map((token) => [token, `hsl(var(--${token}))`]),
        ),
        background: "hsl(var(--background))",
        foreground: "hsl(var(--foreground))",
        "post-meta": "hsl(var(--post-meta))",
        card: {
          DEFAULT: "hsl(var(--card))",
          foreground: "hsl(var(--card-foreground))",
        },
        popover: {
          DEFAULT: "hsl(var(--popover))",
          foreground: "hsl(var(--popover-foreground))",
        },
        primary: {
          DEFAULT: "hsl(var(--primary))",
          foreground: "hsl(var(--primary-foreground))",
        },
        secondary: {
          DEFAULT: "hsl(var(--secondary))",
          foreground: "hsl(var(--secondary-foreground))",
        },
        muted: {
          DEFAULT: "hsl(var(--muted))",
          foreground: "hsl(var(--muted-foreground))",
        },
        accent: {
          DEFAULT: "hsl(var(--accent))",
          foreground: "hsl(var(--accent-foreground))",
        },
        destructive: {
          DEFAULT: "hsl(var(--destructive))",
          foreground: "hsl(var(--destructive-foreground))",
        },
        border: "hsl(var(--border))",
        input: "hsl(var(--input))",
        ring: "hsl(var(--ring))",
        chart: {
          "1": "hsl(var(--chart-1))",
          "2": "hsl(var(--chart-2))",
          "3": "hsl(var(--chart-3))",
          "4": "hsl(var(--chart-4))",
          "5": "hsl(var(--chart-5))",
        },
      },
      animation: {
        arrow: "arrow 1s ease-out infinite",
        "arrow-back": "arrow-back 1s ease-out infinite",
        "slide-up": "slide-up 0.3s ease-in-out",
        "accordion-down": "accordion-down 0.2s ease-out",
        "accordion-up": "accordion-up 0.2s ease-out",
        wiggle: "wiggle 0.5s ease-in-out infinite alternate",
      },
      keyframes: {
        arrow: {
          "0%": {
            transform: "translateX(-50%)",
          },
          "100%": {
            transform: "translateX(0)",
          },
        },
        "arrow-back": {
          "0%": {
            transform: "translateX(50%)",
          },
          "100%": {
            transform: "translateX(0)",
          },
        },
        "slide-up": {
          "0%": {
            transform: "translateY(40px)",
            opacity: "0",
          },
          "100%": {
            transform: "translateY(0%)",
            opacity: "1",
          },
        },
        blink: {},
        "accordion-down": {
          from: {
            height: "0",
          },
          to: {
            height: "var(--radix-accordion-content-height)",
          },
        },
        "accordion-up": {
          from: {
            height: "var(--radix-accordion-content-height)",
          },
          to: {
            height: "0",
          },
        },
        wiggle: {
          "0%": { transform: "rotate(-3deg) scale(1)" },
          "100%": { transform: "rotate(3deg) scale(1.1)" },
        },
      },
    },
  },
  plugins: [
    require("tailwindcss-animate"),
    require("@tailwindcss/typography"),
    require("@midudev/tailwind-animations"),
  ],
  safelist: ["pt-64"],
};
export default config;
