export * from "./generated/api";
export * from "./generated/types";

import { z } from "zod";

export const AnalyzeMangaBody = z.object({
  images: z.array(z.string()).optional(),
  manga_url: z.string().optional(),
  language: z.string().default("ar"),
  psid: z.string().optional(),
  psidts: z.string().optional(),
});

export const SearchMangaBody = z.object({
  title: z.string(),
});

export const GetChaptersBody = z.object({
  url: z.string(),
});

export const VideoGenerateBody = z.object({
  script: z.array(z.object({
    page: z.number(),
    narration: z.string(),
    duration: z.number(),
  })),
  images: z.array(z.string()).optional(),
  manga_url: z.string().optional(),
  language: z.string().default("ar"),
});
