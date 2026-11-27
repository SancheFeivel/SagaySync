// Each group's color, so a card shows at a glance which group posted it.
// - A group with a picture gets the main color of its picture, worked out once per picture
//   version on this phone and saved, so it isn't redone on every launch.
// - A group without one (or with a gray picture) gets a color from a small palette.
import { useEffect, useMemo, useSyncExternalStore } from 'react';
import type { ViewStyle } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import { base64ToBytes, decodePng, PALETTE, pickAccent, toneFrom, type Tone } from './color';
import { useGroupImage } from './groupImages';
import { useStore } from './store';
import { C } from './theme';
import type { Org } from './types';

export type { Tone } from './color';

/** The plain look, used while a picture's color is still being worked out. */
export const NEUTRAL: Tone = { ink: C.navy, tint: C.card, wash: C.card, soft: C.soft, line: C.border };

const KEY = 'groupAccents.v1';
/** Picture color by `${orgId}.${pfpV}`. null = the picture has no clear color. */
let accents: Record<string, string | null> = {};
/** Pictures whose color couldn't be worked out this session. Not saved, so it's tried again next launch. */
const failed = new Set<string>();
const working = new Set<string>();

let version = 0;
const listeners = new Set<() => void>();
const emit = () => { version++; listeners.forEach((l) => l()); };
const subscribe = (l: () => void) => { listeners.add(l); return () => { listeners.delete(l); }; };
const getVersion = () => version;

const ready = AsyncStorage.getItem(KEY)
  .then((raw) => { if (raw) accents = { ...JSON.parse(raw), ...accents }; })
  .catch(() => {})
  .finally(emit);

let saveTimer: ReturnType<typeof setTimeout> | undefined;
function save() {
  clearTimeout(saveTimer);
  saveTimer = setTimeout(() => { AsyncStorage.setItem(KEY, JSON.stringify(accents)).catch(() => {}); }, 400);
}

/** Shrinks the picture to 32×32 and picks its main color. */
async function work(orgId: string, key: string, uri: string) {
  if (working.has(key)) return;
  working.add(key);
  await ready;
  try {
    if (key in accents) return;
    const ctx = ImageManipulator.manipulate(uri).resize({ width: 32, height: 32 });
    const img = await ctx.renderAsync();
    let hex: string | null;
    try {
      const out = await img.saveAsync({ format: SaveFormat.PNG, base64: true });
      const px = decodePng(base64ToBytes(out.base64 ?? ''));
      hex = pickAccent(px.data, px.width, px.height);
    } finally {
      img.release();
      ctx.release();
    }
    // Drop the color of this group's older picture. Group ids can't contain dots.
    Object.keys(accents).forEach((k) => { if (k.startsWith(`${orgId}.`)) delete accents[k]; });
    accents[key] = hex;
    save();
  } catch {
    failed.add(key);
  } finally {
    working.delete(key);
    emit();
  }
}

const tones = new Map<string, Tone>();
const toneOf = (hex: string) => {
  let t = tones.get(hex);
  if (!t) { t = toneFrom(hex); tones.set(hex, t); }
  return t;
};

/** Palette color by the group's place in id order, so it stays put when posts or follows change. */
const sortedIds = new WeakMap<Org[], string[]>();
function paletteTone(org: Org, orgs: Org[]) {
  let ids = sortedIds.get(orgs);
  if (!ids) { ids = orgs.map((o) => o.id).sort(); sortedIds.set(orgs, ids); }
  let i = ids.indexOf(org.id);
  if (i < 0) i = [...org.id].reduce((n, ch) => n + ch.charCodeAt(0), 0); // a group not in the list yet
  return toneOf(PALETTE[i % PALETTE.length]);
}

/** The group's tones: `ink` for bars and letters, `soft` for badges, plus the card wash. */
export function useOrgTone(org: Org | undefined): Tone {
  const { orgs } = useStore();
  const pic = useGroupImage(org, 'pfp');
  const v = useSyncExternalStore(subscribe, getVersion, getVersion);
  const orgId = org?.id;
  const key = orgId && org?.pfpV ? `${orgId}.${org.pfpV}` : null;

  useEffect(() => {
    if (orgId && key && pic && !(key in accents) && !failed.has(key)) work(orgId, key, pic);
  }, [orgId, key, pic]);

  return useMemo(() => {
    if (!org) return NEUTRAL;
    if (key) {
      const hex = accents[key];
      if (hex) return toneOf(hex);
      // Still working it out: stay plain instead of flashing a palette color first.
      if (hex === undefined && !failed.has(key)) return NEUTRAL;
    }
    return paletteTone(org, orgs);
    // `v` changes whenever a color is worked out or loaded.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [org, key, orgs, v]);
}

/**
 * A group's card surface: white with a faint wash of the group's color from the top-left corner,
 * and a border in the same hue. Spread it after CARD.
 */
export const orgSurface = (t: Tone): ViewStyle =>
  t === NEUTRAL
    ? {}
    : { backgroundColor: t.tint, borderColor: t.line, backgroundImage: `linear-gradient(160deg, ${t.wash} 0%, ${C.card} 55%)` };
