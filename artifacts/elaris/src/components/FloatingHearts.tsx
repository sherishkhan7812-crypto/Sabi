import { useEffect, useState } from "react";
import { useTheme } from "@/contexts/ThemeContext";

interface Heart {
  id: number;
  left: number;
  size: number;
  duration: number;
}

export function FloatingHearts() {
  const { theme } = useTheme();
  const [hearts, setHearts] = useState<Heart[]>([]);

  useEffect(() => {
    if (theme !== "romantic") {
      setHearts([]);
      return;
    }

    let idCounter = 0;
    const interval = setInterval(() => {
      const newHeart: Heart = {
        id: idCounter++,
        left: Math.random() * 100,
        size: Math.random() * 15 + 10,
        duration: Math.random() * 5 + 5,
      };
      
      setHearts(prev => [...prev, newHeart]);

      setTimeout(() => {
        setHearts(prev => prev.filter(h => h.id !== newHeart.id));
      }, newHeart.duration * 1000);
      
    }, 1500);

    return () => clearInterval(interval);
  }, [theme]);

  if (theme !== "romantic") return null;

  return (
    <div style={{ position: "fixed", inset: 0, pointerEvents: "none", zIndex: 0, overflow: "hidden" }}>
      {hearts.map(h => (
        <div
          key={h.id}
          className="floating-heart"
          style={{
            left: `${h.left}%`,
            fontSize: `${h.size}px`,
            animationDuration: `${h.duration}s`,
          }}
        >
          ❤️
        </div>
      ))}
    </div>
  );
}
