"use client";

import { useCallback } from "react";

import { useStoredValue } from "@/hooks/use-stored-value";

import { PLAYBACK_RATES } from "./player-logic";

/**
 * Pleyer tanlovlari qurilmada eslab qolinadi (184 §4): sifat, tezlik,
 * ovoz, subtitr va «kino» rejimi.
 */
export type PlayerPrefs = {
  /** `"auto"` yoki pog'ona `id` si. */
  quality: string;
  rate: number;
  volume: number;
  muted: boolean;
  captions: boolean;
  theater: boolean;
};

const KEY = "mehrigiyo-academy-player.v1";

export const DEFAULT_PLAYER_PREFS: PlayerPrefs = {
  quality: "auto",
  rate: 1,
  volume: 1,
  muted: false,
  captions: false,
  theater: false,
};

export function parsePlayerPrefs(raw: string | null): PlayerPrefs {
  if (!raw) return DEFAULT_PLAYER_PREFS;
  try {
    const value = JSON.parse(raw) as Partial<Record<keyof PlayerPrefs, unknown>>;
    const rate = typeof value.rate === "number" && (PLAYBACK_RATES as readonly number[]).includes(value.rate) ? value.rate : 1;
    const volume = typeof value.volume === "number" ? Math.min(1, Math.max(0, value.volume)) : 1;
    return {
      quality: typeof value.quality === "string" && value.quality ? value.quality : "auto",
      rate,
      volume,
      muted: value.muted === true,
      captions: value.captions === true,
      theater: value.theater === true,
    };
  } catch {
    return DEFAULT_PLAYER_PREFS;
  }
}

const serialize = (value: PlayerPrefs) => JSON.stringify(value);

export function usePlayerPrefs(): [PlayerPrefs, (patch: Partial<PlayerPrefs>) => void] {
  const [prefs, setPrefs] = useStoredValue(KEY, parsePlayerPrefs, serialize);
  const update = useCallback((patch: Partial<PlayerPrefs>) => setPrefs({ ...prefs, ...patch }), [prefs, setPrefs]);
  return [prefs, update];
}
