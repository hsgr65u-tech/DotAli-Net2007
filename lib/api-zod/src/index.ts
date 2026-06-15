export * from "./generated/api";

// Generated types barrel (generated/types) is intentionally NOT re-exported here
// because orval names component schemas identically to endpoint body schemas,
// causing export ambiguity. The Zod schemas above cover all runtime validation.
// TypeScript types can be inferred from the Zod schemas: type Foo = z.infer<typeof FooSchema>

import { z } from "zod";

// Aliases for API server routes that use legacy names
export {
  GetMangaChaptersBody as GetChaptersBody,
  GenerateMangaVideoBody as VideoGenerateBody,
} from "./generated/api";

// Re-export TypeScript types selectively (avoiding name collisions)
export type { MangaResult, MangaChapter, MangaAnalysis, MangaScript, ScriptItem } from "./generated/types/index";
