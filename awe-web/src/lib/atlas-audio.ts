"use client";

/// Shared Audio instance for Atlas typewriter ambience so clicking the ATLAS
/// nav tab can start playback synchronously inside the user's click gesture
/// (browsers block `audio.play()` inside async post-navigation effects).

const TRACK = "/audio/atlas-ambience.mp3";
const KEY = "awe_web_ambience";

let player: HTMLAudioElement | null = null;

function getPlayer(): HTMLAudioElement | null {
  if (typeof window === "undefined") return null;
  if (!player) {
    player = new Audio(TRACK);
    player.loop = true;
    player.volume = 0.3;
    player.preload = "auto";
  }
  return player;
}

export function preloadAtlasAmbience() {
  const el = getPlayer();
  if (el && el.readyState === 0) el.load();
}

export function isAmbienceEnabled(): boolean {
  try {
    return localStorage.getItem(KEY) !== "off";
  } catch {
    return true;
  }
}

export function setAmbienceEnabled(enabled: boolean) {
  try {
    localStorage.setItem(KEY, enabled ? "on" : "off");
  } catch {}
  if (enabled) {
    void startAtlasAmbience();
  } else {
    stopAtlasAmbience();
  }
}

export function startAtlasAmbience(): Promise<void> {
  if (!isAmbienceEnabled()) return Promise.resolve();
  const el = getPlayer();
  if (!el) return Promise.resolve();
  el.volume = 0.3;
  return el.play();
}

export function stopAtlasAmbience() {
  if (!player) return;
  player.pause();
}
