/** @type {import('tailwindcss').Config} */
module.exports = {
  content: [
    "./views/**/*.ejs",
    "./public/js/**/*.js",
    "./routes/**/*.js"
  ],
  theme: {
    extend: {
      colors: {
        plum: {
          DEFAULT: "#3B1C5A",
          dark: "#27113E",
          light: "#542B7D",
          soft: "#EFE8F6",
          mist: "#F7F3FB"
        },
        lime: {
          DEFAULT: "#C8F560",
          dark: "#AEDB42",
          soft: "#EEFCC8"
        },
        coral: {
          DEFAULT: "#FF6B5E",
          dark: "#E55144",
          soft: "#FFE8E5"
        },
        cream: {
          DEFAULT: "#FFF8F0",
          dark: "#F5EBDF",
          card: "#FFFFFF"
        }
      },
      fontFamily: {
        heading: ["'Fredoka'", "'Outfit'", "ui-rounded", "'Hiragino Maru Gothic ProN'", "system-ui", "sans-serif"],
        body: ["'Plus Jakarta Sans'", "'DM Sans'", "ui-sans-serif", "system-ui", "-apple-system", "sans-serif"]
      },
      boxShadow: {
        soft: "0 12px 32px -12px rgba(59, 28, 90, 0.14)",
        card: "0 8px 24px -10px rgba(59, 28, 90, 0.12)",
        pop: "6px 6px 0px #3B1C5A",
        "pop-lime": "6px 6px 0px #C8F560",
        "pop-coral": "5px 5px 0px #FF6B5E"
      },
      keyframes: {
        floatSlow: {
          "0%, 100%": { transform: "translateY(0px) rotate(-1deg)" },
          "50%": { transform: "translateY(-14px) rotate(1.2deg)" }
        },
        floatAlt: {
          "0%, 100%": { transform: "translateY(0px) rotate(2deg)" },
          "50%": { transform: "translateY(-10px) rotate(-1.5deg)" }
        },
        marquee: {
          "0%": { transform: "translateX(0%)" },
          "100%": { transform: "translateX(-50%)" }
        }
      },
      animation: {
        "float-slow": "floatSlow 6s ease-in-out infinite",
        "float-alt": "floatAlt 7.5s ease-in-out infinite",
        "float-mid": "floatSlow 5.2s ease-in-out 0.8s infinite",
        marquee: "marquee 24s linear infinite"
      }
    }
  },
  plugins: []
};
