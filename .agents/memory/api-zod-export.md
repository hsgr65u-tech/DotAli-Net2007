---
name: api-zod Orval export conflict resolution
description: Orval generates same identifier as both Zod schema (value) and TypeScript type; caused TS2308 ambiguity.
---

When Orval generates both `generated/api.ts` (Zod schemas as consts) and `generated/types/*.ts` (TS interfaces), identically-named exports collide.

Example: `ParseCookiesBody` exists as both a Zod `const` in `api.ts` AND a `type` in `types/parseCookiesBody.ts`.

**Fix:** In `lib/api-zod/src/index.ts`, do NOT `export * from "./generated/types"` or `export type * from "./generated/types"`. Instead selectively re-export only the needed TypeScript types:
```ts
export * from "./generated/api";
export type { MangaResult, MangaChapter, ... } from "./generated/types/index";
```

**Why:** TypeScript 5 still sees ambiguity even with `export type *` when both a value and a type share the same name from different re-export chains.
