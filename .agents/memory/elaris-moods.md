---
name: Elaris Mood System
description: Three separate user status systems stored on users/{uid}
---

**Three distinct systems (do NOT conflate):**
1. **Mood** (`mood` + `moodLabel`) — How I'm feeling. 30+ options in MOOD_CATEGORIES. Shown with emoji ring on avatar and in chat header.
2. **Relationship Status** (`relationshipStatus`) — Who this person is to me. Permanent until changed. 12 options in RELATIONSHIP_STATUSES. Shown as pill badge under name.
3. **Availability** (`availability` + `availabilityText`) — What I'm currently doing. 17 options in AVAILABILITY_OPTIONS. Shown in chat header.

**Exports:** All three arrays exported from `src/pages/Profile.tsx` and imported in Chat.tsx.

**Chat mood ring:** Stored on `chats/{chatId}.mood_{uid}` (NOT on users/{uid}) — this is the per-chat mood ring, separate from profile mood.

**Notes behavior:** 
- Their note for me → shown as read-only banner at top of chat (no edit there)
- My note for them → opens from pencil icon in chat header (silent save, no system message)
- noteUpdate type messages are filtered out of visible chat (`visibleMessages` filter in Chat.tsx)
