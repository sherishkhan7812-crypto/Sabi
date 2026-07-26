import { createContext, useContext, useEffect, useState, ReactNode } from "react";

export type Theme = "dark" | "light" | "romantic" | "ocean" | "forest" | "galaxy";

export interface ThemeOption {
  id: Theme;
  label: string;
  emoji: string;
  swatch: string;
  accent: string;
  description: string;
}

export const THEME_OPTIONS: ThemeOption[] = [
  { id: "dark",     label: "Gold Luxury",    emoji: "✨", swatch: "#080808",  accent: "#c9a84c", description: "Classic black & gold" },
  { id: "light",    label: "Pure White",     emoji: "🤍", swatch: "#f5f0e8",  accent: "#a07830", description: "Elegant white & gold" },
  { id: "romantic", label: "Pink Romantic",  emoji: "🌸", swatch: "#1a0818",  accent: "#ff8fb4", description: "Soft pinks & hearts" },
  { id: "ocean",    label: "Ocean Blue",     emoji: "🌊", swatch: "#040d1a",  accent: "#38bdf8", description: "Deep blue & glass" },
  { id: "forest",   label: "Forest Green",   emoji: "🌿", swatch: "#061209",  accent: "#4ade80", description: "Nature & soft green" },
  { id: "galaxy",   label: "Purple Galaxy",  emoji: "🔮", swatch: "#0a0414",  accent: "#a855f7", description: "Purple & stardust" },
];

interface ThemeContextType {
  theme: Theme;
  setTheme: (theme: Theme) => void;
}

const ThemeContext = createContext<ThemeContextType | null>(null);

export function ThemeProvider({ children }: { children: ReactNode }) {
  const [theme, setTheme] = useState<Theme>(() => {
    const saved = localStorage.getItem("elaris-theme");
    return (saved as Theme) || "dark";
  });

  useEffect(() => {
    document.documentElement.setAttribute("data-theme", theme);
    localStorage.setItem("elaris-theme", theme);
  }, [theme]);

  return (
    <ThemeContext.Provider value={{ theme, setTheme }}>
      {children}
    </ThemeContext.Provider>
  );
}

export function useTheme() {
  const ctx = useContext(ThemeContext);
  if (!ctx) throw new Error("useTheme must be used within ThemeProvider");
  return ctx;
}
