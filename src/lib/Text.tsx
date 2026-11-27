import React, { createContext, useContext } from 'react';
import { Text as RNText, StyleSheet, TextProps, TextStyle } from 'react-native';
import { FONT, SERIF } from './theme';

/**
 * The app's Text. Use it everywhere instead of react-native's.
 *
 * Fraunces and Atkinson Hyperlegible Next ship one file per weight, and Android ignores fontWeight on
 * a custom font (or fakes a bold on top of one). So this turns fontWeight into the matching file:
 * fontFamily: SERIF → Fraunces 600 or 700, no fontFamily → Atkinson 400, 600, 700 or 800.
 * Text nested inside Text keeps its parent's face unless it sets its own.
 */
type Face = 'serif' | 'sans';
const Parent = createContext<Face | null>(null);

const weightOf = (w: TextStyle['fontWeight']) => (w === 'bold' ? 700 : w === 'normal' || w == null ? 400 : Number(w) || 400);

function fileFor(face: Face, w: number) {
  if (face === 'serif') return w >= 700 ? FONT.serif700 : FONT.serif600;
  if (w >= 800) return FONT.sans800;
  if (w >= 700) return FONT.sans700;
  if (w >= 600) return FONT.sans600;
  return FONT.sans400;
}

const isSerif = (fam?: string) => !!fam && (fam === SERIF || fam.startsWith('Fraunces'));

export function Text({ style, ...rest }: TextProps) {
  const parent = useContext(Parent);
  const flat = (StyleSheet.flatten(style) ?? {}) as TextStyle;
  const fam = flat.fontFamily;

  // Some other font set on purpose (none today): leave it alone.
  if (fam && !isSerif(fam) && !fam.startsWith('AtkinsonHyperlegible')) return <RNText style={style} {...rest} />;

  const face: Face = fam ? (isSerif(fam) ? 'serif' : 'sans') : parent ?? 'sans';
  // Nested text with no font or weight of its own inherits its parent's file as-is.
  const inherit = parent && !fam && flat.fontWeight == null;
  const fontFamily = inherit ? undefined : fileFor(face, weightOf(flat.fontWeight ?? (face === 'serif' ? '700' : undefined)));

  return (
    <Parent.Provider value={face}>
      <RNText style={[style, fontFamily ? { fontFamily, fontWeight: 'normal' } : null]} {...rest} />
    </Parent.Provider>
  );
}
