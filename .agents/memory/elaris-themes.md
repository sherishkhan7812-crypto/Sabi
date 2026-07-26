---
name: Elaris Theme System
description: 6 themes via CSS custom properties on data-theme attribute
---

**Rule:** Themes are set via `document.documentElement.setAttribute("data-theme", theme)`. All component styling uses CSS vars, never hardcoded colors.

**Why:** Ensures every page and component responds to theme changes without component-level logic.

**Themes:** dark (Gold Luxury), light (Pure White & Gold), romantic (Pink Romantic), ocean (Ocean Blue), forest (Forest Green), galaxy (Purple Galaxy).

**Key vars per theme:** --bg-primary, --bg-secondary, --bg-card, --bg-glass, --border-gold, --border-subtle, --text-primary, --text-secondary, --text-gold, --gold, --gold-light, --gold-dark, --bubble-sent-bg, --bubble-sent-color, --bubble-recv-bg, --bubble-recv-border, --bubble-recv-color, --nav-bg, --input-bg, --anim-orb1, --anim-orb2.

**Bubble colors:** .bubble-sent and .bubble-recv use CSS vars so they change per theme automatically.

**ThemeContext:** src/contexts/ThemeContext.tsx exports Theme type, THEME_OPTIONS array, ThemeProvider, useTheme.
