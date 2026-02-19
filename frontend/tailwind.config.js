/** @type {import('tailwindcss').Config} */
module.exports = {
  content: ["./app/**/*.{js,jsx,ts,tsx}", "./components/**/*.{js,jsx,ts,tsx}"],
  presets: [require("nativewind/preset")],
  theme: {
    extend: {
      colors: {
        primary: {
          DEFAULT: "#315762",
          dark: "#274650",
          light: "#416975",
        },
        secondary: {
          DEFAULT: "#EFEFEF",
          dark: "#E0E0E0",
          light: "#F5F5F5",
        },
      },
    },
  },
  plugins: [],
};
