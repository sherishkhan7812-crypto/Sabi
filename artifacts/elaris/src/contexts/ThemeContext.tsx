import { createContext, useContext, useState, useEffect, ReactNode } from "react";

export const THEMES = [
  { id: "dark-luxury",    name: "Dark Luxury",    accent: "#c9a84c", bg: "#080808", desc: "Black & gold — default" },
  { id: "glassmorphism",  name: "Glassmorphism",  accent: "#7c3aed", bg: "#0a0a14", desc: "Purple glass & blur" },
  { id: "ocean",          name: "Ocean Blue",     accent: "#0ea5e9", bg: "#020c18", desc: "Deep navy & cyan" },
  { id: "sunset",         name: "Sunset",         accent: "#f97316", bg: "#0d0503", desc: "Warm amber & orange" },
  { id: "cyber",          name: "Cyber",          accent: "#22c55e", bg: "#020a04", desc: "Neon green tech" },
  { id: "rose",           name: "Rose Gold",      accent: "#e879a0", bg: "#0d050a", desc: "Pink & rose gold" },
  { id: "premium-gold",   name: "Premium Gold",   accent: "#d4a853", bg: "#050400", desc: "Rich amber luxury" },
] as const;

export type ThemeId = typeof THEMES[number]["id"];

interface ThemeContextType {
  theme: ThemeId;
  setTheme: (t: ThemeId) => void;
}

const ThemeContext = createContext<ThemeContextType>({ theme: "dark-luxury", setTheme: () => {} });

export function ThemeProvider({ children }: { children: ReactNode }) {
  const [theme, setThemeState] = useState<ThemeId>(() => {
    const saved = localStorage.getItem("elaris-theme");
    return (THEMES.some(t => t.id === saved) ? saved : "dark-luxury") as ThemeId;
  });

  const setTheme = (t: ThemeId) => {
    setThemeState(t);
    localStorage.setItem("elaris-theme", t);
  };

  useEffect(() => {
    document.documentElement.setAttribute("data-theme", theme);
  }, [theme]);

  return (
    <ThemeContext.Provider value={{ theme, setTheme }}>
      {children}
    </ThemeContext.Provider>
  );
}

export function useTheme() {
  return useContext(ThemeContext);
}
