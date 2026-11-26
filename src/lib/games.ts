// Модуль для работы с коллекцией игр через Astro Content Collections
import { getCollection } from "astro:content";

// Тип игры на основе схемы Content Collection
export interface GameItem {
  id: number;
  name: string;
  type: string;
  developer: string;
  publisher: string;
  releaseDate: string;
  platforms: string[];
  price: {
    base: number;
    current: number;
    currency: string;
    discount?: number | null;
  };
  images: {
    header: string;
    capsule: string;
    background: string;
  };
  screenshots: string[];
  genres: string[];
  description: {
    short: string;
    full: string;
  };
  steam: {
    appid: number;
    requiredAge: number;
    isFree: boolean;
    releaseStatus: string;
    url: string;
  };
  ratings: {
    totalPositive: number;
    totalNegative: number;
    score: number;
  };
  popularity: {
    currentPlayers: number;
    peakAllTime: number;
    peakLast30Days: number;
  };
  features: Record<string, boolean>;
  languages: Array<{
    code: string;
    name: string;
    interface: boolean;
    audio: boolean;
    subtitles: boolean;
  }>;
  body?: string;
}

// Получить все игры из файловой CMS (Content Collections)
export async function getAllGames(): Promise<GameItem[]> {
  const collection = await getCollection("games");
  return collection.map((entry) => ({
    ...entry.data,
    body: entry.body,
  }));
}

// Получить игру по ее числовому ID
export async function getGameById(id: number): Promise<GameItem | undefined> {
  const games = await getAllGames();
  return games.find((g) => g.id === Number(id));
}

// Получить рекомендуемые игры для главной карусели
export async function getFeaturedGames(): Promise<GameItem[]> {
  const games = await getAllGames();
  const featuredIds = [1808500, 1091500, 1245620, 553850, 1086940];
  return featuredIds
    .map((id) => games.find((g) => g.id === id))
    .filter((g): g is GameItem => Boolean(g));
}

// Получить игры со специальными скидками
export async function getSpecialOffers(): Promise<GameItem[]> {
  const games = await getAllGames();
  const specialIds = [1091500, 292030, 1174180, 367520, 620, 1086940];
  return specialIds
    .map((id) => games.find((g) => g.id === id))
    .filter((g): g is GameItem => Boolean(g));
}

// Получить бесплатные игры
export async function getFreeGames(): Promise<GameItem[]> {
  const games = await getAllGames();
  const freeIds = [730, 570, 1172470, 578080];
  return freeIds
    .map((id) => games.find((g) => g.id === id))
    .filter((g): g is GameItem => Boolean(g));
}

// Получить лидеров продаж (бестселлеры)
export async function getBestsellers(): Promise<GameItem[]> {
  const games = await getAllGames();
  const bestsellerIds = [1086940, 1245620, 271590, 553850, 730, 252490];
  return bestsellerIds
    .map((id) => games.find((g) => g.id === id))
    .filter((g): g is GameItem => Boolean(g));
}

// Получить недавно обновленные игры (Recently Updated)
export async function getRecentlyUpdated(): Promise<GameItem[]> {
  const games = await getAllGames();
  const recentIds = [1091500, 1086940, 252490, 553850];
  return recentIds
    .map((id) => games.find((g) => g.id === id))
    .filter((g): g is GameItem => Boolean(g));
}

// Получить игры стоимостью до 400 ₽ / $5 (Under $5)
export async function getUnder5Games(): Promise<GameItem[]> {
  const games = await getAllGames();
  const under5Ids = [620, 292030, 367520];
  return under5Ids
    .map((id) => games.find((g) => g.id === id))
    .filter((g): g is GameItem => Boolean(g));
}

