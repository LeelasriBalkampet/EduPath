/** @type {import('tailwindcss').Config} */
export default {
  darkMode: ["class"],
  content: ["./index.html", "./src/**/*.{js,jsx}"],
  theme: {
    extend: {
      colors: {
        background: "#f5f6f2",
        foreground: "#222b2a",

        card: "#ffffff",
        border: "#dce2dd",

        primary: "#32644f",
        "primary-foreground": "#ffffff",

        accent: "#44596f",
        "accent-foreground": "#ffffff",

        muted: "#edf1ed",
        "muted-foreground": "#5d6a65",

        destructive: "#b44949",
        "destructive-foreground": "#ffffff",

        success: "#3c7758",
        "success-foreground": "#ffffff",

        warning: "#aa792b",
        "warning-foreground": "#ffffff",

        popover: "#ffffff",
        "popover-foreground": "#222b2a",
      },
      borderRadius: {
        xl: "1rem",
        "2xl": "1.25rem",
      },
    },
  },
  plugins: [],
};
