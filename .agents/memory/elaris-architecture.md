---
name: Elaris Architecture
description: Critical constraint — all Firestore writes/reads use REST, not SDK
---

**Rule:** All Firestore writes and one-shot reads MUST use `firestoreRest.ts` (plain HTTPS REST API). Only `onSnapshot` (real-time listeners) uses the Firebase SDK.

**Why:** Replit's reverse proxy blocks gRPC-Web (WebSocket transport) used by Firebase SDK for writes. Plain HTTPS works fine.

**How to apply:** Any new feature that reads or writes Firestore: use `restGetDoc`, `restSetDoc`, `restUpdateDoc`, `restAddDoc`, `restDeleteDoc`, `restQuery`. Never `setDoc`, `updateDoc`, `addDoc`, `getDoc` from firebase/firestore SDK.

**Key paths:**
- `users/{uid}` — user profile (displayName, username, avatar, mood, moodLabel, relationshipStatus, availability, availabilityText, bio, isPrivate, friends)
- `usernames/{username}` — maps username → {uid}
- `chats/{chatId}` — chat meta (members, lastMessage, lastAt, mood_{uid}, unread_{uid})
- `chats/{chatId}/messages/{msgId}` — messages
- `chats/{chatId}/notes/{uid}_for_{otherUid}` — personal notes (per direction)
- `friendRequests/{fromUid}_{toUid}` — friend requests
- `users/{uid}/saved/{msgId}` — saved messages
