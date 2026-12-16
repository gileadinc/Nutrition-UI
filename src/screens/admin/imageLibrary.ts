"use client";

import { useSyncExternalStore } from "react";
import type { AdminContentKind } from "@/lib/api";

/**
 * The Studio's image library. The API has no upload or generation endpoint, so images live in
 * this browser's localStorage (the screens say so). Generated images are SIMULATED, watermarked
 * placeholders. Library images can be linked to catalogue items here as placeholders, but are never
 * sent to the API — only a hosted https image URL set on the item is real.
 */
export interface LibraryImage {
  id: string;
  source: "uploaded" | "generated";
  /** data: URL (a downscaled upload or a simulated SVG). */
  src: string;
  alt: string;
  /** What was asked for, or the uploaded file's name. */
  title: string;
  createdAt: number;
  vessel?: Vessel;
}

export type Vessel = "plate" | "bowl";

/** Placeholder links: `${kind}:${id}` → library image id. */
type Links = Record<string, string>;

interface State {
  images: LibraryImage[];
  links: Links;
}

const KEY = "forkthis.admin.library";
const listeners = new Set<() => void>();
const EMPTY: State = { images: [], links: {} };
let cache: State | null = null;

function read(): State {
  if (cache) return cache;
  try {
    const raw = window.localStorage.getItem(KEY);
    cache = raw ? { ...EMPTY, ...(JSON.parse(raw) as State) } : EMPTY;
  } catch {
    cache = EMPTY;
  }
  return cache;
}

function write(next: State): string | null {
  cache = next;
  let error: string | null = null;
  try {
    window.localStorage.setItem(KEY, JSON.stringify(next));
  } catch {
    error = "This browser's storage is full, so the library change won't survive a reload.";
  }
  listeners.forEach((l) => l());
  return error;
}

const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => listeners.delete(l);
};

export function useLibrary(): State {
  return useSyncExternalStore(subscribe, read, () => EMPTY);
}

const newId = () => `img_${Date.now().toString(36)}${Math.random().toString(36).slice(2, 7)}`;

export function addImage(img: Omit<LibraryImage, "id" | "createdAt">): {
  image: LibraryImage;
  error: string | null;
} {
  const image = { ...img, id: newId(), createdAt: Date.now() };
  const s = read();
  return { image, error: write({ ...s, images: [image, ...s.images] }) };
}

export function updateImage(id: string, patch: Partial<Pick<LibraryImage, "alt" | "title">>) {
  const s = read();
  write({ ...s, images: s.images.map((i) => (i.id === id ? { ...i, ...patch } : i)) });
}

export function removeImage(id: string) {
  const s = read();
  const links = Object.fromEntries(Object.entries(s.links).filter(([, v]) => v !== id));
  write({ images: s.images.filter((i) => i.id !== id), links });
}

export const linkKey = (kind: AdminContentKind, id: string) => `${kind}:${id}`;

export function linkPlaceholder(kind: AdminContentKind, itemId: string, imageId: string | null) {
  const s = read();
  const links = { ...s.links };
  if (imageId) links[linkKey(kind, itemId)] = imageId;
  else delete links[linkKey(kind, itemId)];
  write({ ...s, links });
}

export function placeholderFor(state: State, kind: AdminContentKind, itemId: string) {
  const id = state.links[linkKey(kind, itemId)];
  return id ? (state.images.find((i) => i.id === id) ?? null) : null;
}

export const usedBy = (state: State, imageId: string) =>
  Object.values(state.links).filter((v) => v === imageId).length;

/** Downscale an uploaded file to a JPEG data URL small enough for localStorage. */
export async function fileToDataUrl(file: File, maxSide = 1024): Promise<string> {
  if (!/^image\/(jpeg|png|webp)$/.test(file.type)) throw new Error("Use a JPEG, PNG or WebP image.");
  if (file.size > 10 * 1024 * 1024) throw new Error("That file is over 10 MB.");
  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error("That file couldn't be read as an image."));
      el.src = url;
    });
    const scale = Math.min(1, maxSide / Math.max(img.width, img.height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(img.width * scale);
    canvas.height = Math.round(img.height * scale);
    canvas.getContext("2d")!.drawImage(img, 0, 0, canvas.width, canvas.height);
    return canvas.toDataURL("image/jpeg", 0.82);
  } finally {
    URL.revokeObjectURL(url);
  }
}

function hash(s: string) {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return h >>> 0;
}

const FOOD = ["#c8673c", "#b5532f", "#8aa16b", "#6f8559", "#e09a47", "#a0603f", "#d4874e"];
const BACKS = ["#e9dcc6", "#efe3d1", "#e6ddd0", "#ece0cc"];

/** A flat, watermarked SVG placeholder — what "generation" produces while it is simulated. */
export function simulatedImage(seed: string, vessel: Vessel): string {
  let h = hash(seed);
  const rnd = () => {
    h = Math.imul(h ^ (h >>> 15), 2246822507) >>> 0;
    h = Math.imul(h ^ (h >>> 13), 3266489909) >>> 0;
    return (h >>> 0) / 4294967296;
  };
  const back = BACKS[Math.floor(rnd() * BACKS.length)];
  const blobs = Array.from({ length: 3 + Math.floor(rnd() * 3) }, () => {
    const a = rnd() * Math.PI * 2;
    const r = rnd() * 70;
    return `<circle cx="${(400 + Math.cos(a) * r).toFixed(0)}" cy="${(290 + Math.sin(a) * r * (vessel === "plate" ? 0.7 : 1)).toFixed(0)}" r="${(22 + rnd() * 26).toFixed(0)}" fill="${FOOD[Math.floor(rnd() * FOOD.length)]}" opacity="0.92"/>`;
  }).join("");
  const dish =
    vessel === "bowl"
      ? `<circle cx="400" cy="290" r="150" fill="#ddd0b8"/><circle cx="400" cy="290" r="128" fill="#e8dcc6"/>`
      : `<ellipse cx="400" cy="290" rx="185" ry="125" fill="#d9ccb3"/>`;
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 600"><rect width="800" height="600" fill="${back}"/>${dish}${blobs}<text x="400" y="575" text-anchor="middle" font-family="sans-serif" font-size="16" fill="#7a6e5c">SIMULATED — not a photograph</text></svg>`;
  return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
}
