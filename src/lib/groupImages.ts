// Group pictures and banners.
// - Picking: a photo from the library, cropped in-app, shrunk to a small PNG or JPEG before upload.
// - Showing: each image is downloaded once per version and kept as a file on the phone, so opening
//   the app doesn't re-download it, and it still shows offline.
import { useEffect, useState } from 'react';
import { Platform } from 'react-native';
import { Directory, File, Paths } from 'expo-file-system';
import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import * as ImagePicker from 'expo-image-picker';
import { repo } from './repo';
import type { GroupImageKind, Org } from './types';

/** Saved size in pixels, and the most bytes the app uploads. firestore.rules allows a little more. */
export const IMAGE_SPEC = {
  pfp: { w: 256, h: 256, maxBytes: 100_000 },
  banner: { w: 1200, h: 400, maxBytes: 300_000 },
} as const;
/** Banner width ÷ height. */
export const BANNER_RATIO = 3;
/** Width ÷ height of each kind, for the cropper. */
export const RATIO = { pfp: 1, banner: BANNER_RATIO } as const;

/** A photo ready for cropping: upright, at most `max` px on its long side. */
export type Picked = { uri: string; width: number; height: number };
export type CropRect = { originX: number; originY: number; width: number; height: number };

const NATIVE = Platform.OS !== 'web';
export const versionOf = (org: Org, kind: GroupImageKind) => (kind === 'pfp' ? org.pfpV : org.bannerV);

/* ---------- Saved copies on the phone ---------- */

// Group ids can't contain dots, so one group's file names never start with another group's prefix.
// No extension: a picture may be PNG (logos keep their transparency) or JPEG; image loaders read the bytes.
const fileName = (orgId: string, kind: GroupImageKind, v: number) => `${orgId}.${kind}.${v}`;
/** PNG data starts with "iVBOR" in base64; everything else the app saves is JPEG. */
const mimeOf = (base64: string) => (base64.startsWith('iVBOR') ? 'image/png' : 'image/jpeg');
const versionInName = (name: string) => Number(name.split('.')[2]) || 0;

let folder: Directory | null = null;
function dir() {
  if (!folder) folder = new Directory(Paths.document, 'group-images');
  if (!folder.exists) folder.create({ intermediates: true, idempotent: true });
  return folder;
}
const savedFiles = (prefix: string) =>
  dir().list().filter((f): f is File => f instanceof File && f.name.startsWith(prefix));

/** uri by file name. A list with 20 posts from one group checks the disk once, not 20 times. */
const mem = new Map<string, string>();
const inflight = new Map<string, Promise<string | null>>();

function savedUri(orgId: string, kind: GroupImageKind, v: number): string | null {
  const name = fileName(orgId, kind, v);
  const hit = mem.get(name);
  if (hit || !NATIVE) return hit ?? null;
  try {
    const f = new File(dir(), name);
    if (f.exists) {
      mem.set(name, f.uri);
      return f.uri;
    }
  } catch {}
  return null;
}

/** The newest saved version of this image, if any. Shown when the current one can't be downloaded. */
function newestSaved(orgId: string, kind: GroupImageKind): string | null {
  if (!NATIVE) return null;
  try {
    const files = savedFiles(`${orgId}.${kind}.`).sort((a, b) => versionInName(b.name) - versionInName(a.name));
    return files[0]?.uri ?? null;
  } catch {
    return null;
  }
}

/** Keeps a base64 image as this version's saved copy, and drops older versions of the same image. */
export async function keepGroupImage(orgId: string, kind: GroupImageKind, v: number, base64: string): Promise<string> {
  const name = fileName(orgId, kind, v);
  if (!NATIVE) {
    const uri = `data:${mimeOf(base64)};base64,${base64}`;
    mem.set(name, uri);
    return uri;
  }
  const f = new File(dir(), name);
  if (!f.exists) f.create();
  await f.write(base64, { encoding: 'base64' });
  mem.set(name, f.uri);
  try {
    savedFiles(`${orgId}.${kind}.`).filter((x) => x.name !== name).forEach((x) => { mem.delete(x.name); x.delete(); });
  } catch {}
  return f.uri;
}

/** Downloads this version once, however many components ask at the same time. */
function load(orgId: string, kind: GroupImageKind, v: number): Promise<string | null> {
  const name = fileName(orgId, kind, v);
  let p = inflight.get(name);
  if (!p) {
    p = (async () => {
      try {
        const base64 = await repo.groupImage(orgId, kind);
        return base64 ? await keepGroupImage(orgId, kind, v, base64) : null;
      } catch {
        return newestSaved(orgId, kind); // offline: an older copy beats the letters
      } finally {
        inflight.delete(name);
      }
    })();
    inflight.set(name, p);
  }
  return p;
}

/** The group's picture or banner as a uri for <Image>, or null when it has none (or it's still loading). */
export function useGroupImage(org: Org | undefined, kind: GroupImageKind): string | null {
  const v = org ? versionOf(org, kind) : undefined;
  const orgId = org?.id;
  const [state, setState] = useState<{ key: string; uri: string | null }>(() => ({
    key: orgId && v ? fileName(orgId, kind, v) : '',
    uri: orgId && v ? savedUri(orgId, kind, v) : null,
  }));

  useEffect(() => {
    // Already on the phone: the render below picks it up without a download.
    if (!orgId || !v || savedUri(orgId, kind, v)) return;
    const key = fileName(orgId, kind, v);
    let alive = true;
    load(orgId, kind, v).then((uri) => { if (alive) setState({ key, uri }); });
    return () => { alive = false; };
  }, [orgId, kind, v]);

  if (!orgId || !v) return null;
  const key = fileName(orgId, kind, v);
  // A saved copy wins. Otherwise, while a new version downloads, keep showing this group's
  // previous image rather than flashing the letters.
  return savedUri(orgId, kind, v) ?? (state.key === key || state.key.startsWith(`${orgId}.${kind}.`) ? state.uri : null);
}

/**
 * Deletes saved copies that no longer match any group's current picture or banner (a group was
 * removed, or its image changed or was removed on another phone). Call after a successful load.
 */
export function pruneGroupImages(orgs: Org[]) {
  if (!NATIVE) return;
  try {
    const current = new Set<string>();
    orgs.forEach((o) => {
      if (o.pfpV) current.add(fileName(o.id, 'pfp', o.pfpV));
      if (o.bannerV) current.add(fileName(o.id, 'banner', o.bannerV));
    });
    dir().list().forEach((f) => {
      if (f instanceof File && !current.has(f.name)) {
        mem.delete(f.name);
        f.delete();
      }
    });
  } catch {}
}

/* ---------- Picking and shrinking ---------- */

/**
 * Opens the photo library. No system crop step: on iPhone it is always square and it re-saves the
 * photo, which can lose a logo's transparency. The app's own cropper (PhotoCropper) is used instead.
 */
export async function pickPhoto(kind: GroupImageKind): Promise<Picked | null> {
  const r = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 1 });
  const a = r.canceled ? null : r.assets?.[0];
  if (!a) return null;
  // Re-save once: turns the photo upright and makes it small enough to crop without using much
  // memory. The picture stays PNG so a transparent logo keeps its transparency.
  const max = kind === 'pfp' ? 1024 : 2400;
  const ctx = ImageManipulator.manipulate(a.uri, { maxWidth: max, maxHeight: max });
  const img = await ctx.renderAsync();
  try {
    const out = await img.saveAsync(kind === 'pfp' ? { format: SaveFormat.PNG } : { format: SaveFormat.JPEG, compress: 0.92 });
    return { uri: out.uri, width: out.width, height: out.height };
  } finally {
    img.release();
    ctx.release();
  }
}

const base64Bytes = (b: string) => Math.floor((b.length * 3) / 4) - (b.endsWith('==') ? 2 : b.endsWith('=') ? 1 : 0);

/**
 * Crops and resizes to the saved size, then saves it small enough for the upload cap. A picture is
 * tried as PNG first (a logo stays crisp and keeps its transparency); anything too big for that, and
 * every banner, becomes JPEG at the highest quality that fits. Returns base64.
 * Throws if even the lowest quality is too big (very unlikely at these sizes).
 */
export async function shrink(kind: GroupImageKind, uri: string, crop: CropRect): Promise<string> {
  const spec = IMAGE_SPEC[kind];
  const ctx = ImageManipulator.manipulate(uri).crop(crop).resize({ width: spec.w, height: spec.h });
  const img = await ctx.renderAsync();
  try {
    const tries = [
      ...(kind === 'pfp' ? [{ format: SaveFormat.PNG }] : []),
      ...[0.8, 0.65, 0.5, 0.35].map((compress) => ({ format: SaveFormat.JPEG, compress })),
    ];
    for (const opts of tries) {
      const out = await img.saveAsync({ ...opts, base64: true });
      if (out.base64 && base64Bytes(out.base64) <= spec.maxBytes) return out.base64;
    }
  } finally {
    img.release();
    ctx.release();
  }
  throw new Error('Image too large');
}
