// Конфигурация коллекций контента Astro (Content Collections)
import { defineCollection } from "astro:content";
import { z } from "astro/zod";
import { glob } from "astro/loaders";

// Коллекция игр в формате Markdown
const games = defineCollection({
  loader: glob({ pattern: "**/*.md", base: "./src/content/games" }),
  schema: z.object({
    id: z.number(),
    name: z.string(),
    type: z.string().default("game"),
    developer: z.string(),
    publisher: z.string(),
    releaseDate: z.string(),
    platforms: z.array(z.string()),
    price: z.object({
      base: z.number(),
      current: z.number(),
      currency: z.string().default("USD"),
      discount: z.number().nullable().optional(),
    }),
    images: z.object({
      header: z.string(),
      capsule: z.string(),
      background: z.string(),
    }),
    screenshots: z.array(z.string()),
    genres: z.array(z.string()),
    description: z.object({
      short: z.string(),
      full: z.string(),
    }),
    steam: z.object({
      appid: z.number(),
      requiredAge: z.number().default(0),
      isFree: z.boolean().default(false),
      releaseStatus: z.string().default("released"),
      url: z.string(),
    }),
    ratings: z.object({
      totalPositive: z.number(),
      totalNegative: z.number().default(0),
      score: z.number(),
    }),
    popularity: z.object({
      currentPlayers: z.number(),
      peakAllTime: z.number(),
      peakLast30Days: z.number(),
    }),
    features: z.record(z.string(), z.boolean()).optional().default({}),
    languages: z.array(z.any()).optional().default([]),
    lastUpdated: z.string().optional(),
  }),
});

export const collections = { games };
