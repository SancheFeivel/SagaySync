import React, { ReactNode } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Text } from './Text';
import { Image } from 'expo-image';
import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { C, ICON, PRESSED, R, SERIF, SP, TYPE } from './theme';
import { Org } from './types';
import { Monogram } from './ui';
import { BANNER_RATIO, useGroupImage } from './groupImages';
import { useOrgTone } from './orgTone';
import { mix, withAlpha } from './color';

const AVATAR = 72;
const RING = 3; // white edge around the picture, so it stands off the banner
/** How much of the group's soft tone covers the blurred banner behind the name. Lower = more banner color shows. */
const VEIL = 0.8;

/**
 * Top of a group's page: banner (or a band in the group's color), the group's picture overlapping it,
 * name, full name, and `action` (the Follow button). The picture and banner editor shows the same
 * component as its preview, so officers see exactly what students will.
 *
 * With a banner, there's no hard edge where it ends: its lower part fades into the group's soft tone,
 * and below that a blurred copy of the banner shows faintly through, so its colors carry down behind
 * the name. Without one, the header is a single wash of the group's color, strongest at the top.
 */
export function GroupHeader({ org, action, onEdit, back = true }: {
  org: Org; action?: ReactNode; onEdit?: () => void; back?: boolean;
}) {
  const banner = useGroupImage(org, 'banner');
  const tone = useOrgTone(org);
  const onPhoto = !!banner;
  return (
    <View
      style={[
        s.head,
        { backgroundColor: tone.soft, borderColor: tone.line },
        !banner && { backgroundImage: `linear-gradient(to bottom, ${mix('#ffffff', tone.ink, 0.3)} 0%, ${tone.soft} 40%, ${tone.tint} 100%)` },
      ]}
    >
      {banner ? (
        <>
          {/* Shows faintly through the wash under the banner. */}
          <Image source={{ uri: banner }} style={[StyleSheet.absoluteFill, s.backdrop]} contentFit="cover" blurRadius={25} accessible={false} />
          <View>
            <Image source={{ uri: banner }} style={s.banner} contentFit="cover" transition={150} accessible={false} />
            {/* Ends in the solid soft tone, the same color the section below starts with, so there's no seam. */}
            <View pointerEvents="none" style={[s.fade, { backgroundImage: `linear-gradient(to bottom, ${withAlpha(tone.soft, 0)} 40%, ${tone.soft} 100%)` }]} />
          </View>
        </>
      ) : (
        <View style={s.plain}><View pointerEvents="none" style={s.ring} /></View>
      )}
      {back || onEdit ? (
        <View style={s.topRow} pointerEvents="box-none">
          {back ? <RoundButton icon="chevron-back" label="Back" onPress={() => router.back()} onPhoto={onPhoto} ink={tone.ink} /> : <View />}
          {onEdit ? <RoundButton icon="image-outline" label="Edit picture and banner" onPress={onEdit} onPhoto={onPhoto} ink={tone.ink} /> : null}
        </View>
      ) : null}
      <View
        style={[s.body, banner && {
          backgroundImage: `linear-gradient(to bottom, ${tone.soft} 0%, ${withAlpha(tone.soft, VEIL)} 55%, ${withAlpha(tone.soft, 0.9)} 100%)`,
        }]}
      >
        <View style={s.avatar}><Monogram org={org} size={AVATAR} inverted /></View>
        <Text style={s.name}>{org.name}</Text>
        {org.fullName ? <Text style={s.full}>{org.fullName}</Text> : null}
        {action}
      </View>
    </View>
  );
}

/**
 * See-through round icon button for the header, so it doesn't cover the banner. Over a photo it's
 * a dark glass with a white icon, which shows on any banner; on the colored band it's a light glass.
 */
function RoundButton({ icon, label, onPress, onPhoto, ink }: {
  icon: keyof typeof Ionicons.glyphMap; label: string; onPress: () => void; onPhoto: boolean; ink: string;
}) {
  return (
    <Pressable
      accessibilityRole="button" accessibilityLabel={label} onPress={onPress} hitSlop={4}
      style={({ pressed }) => [s.round, onPhoto ? s.roundOnPhoto : s.roundOnBand, pressed && PRESSED]}
    >
      <Ionicons name={icon} size={ICON.md} color={onPhoto ? '#fff' : ink} />
    </Pressable>
  );
}

const ROUND = 40; // a bit under MIN_TAP so it covers less of the banner; hitSlop brings the tap area to 48

const s = StyleSheet.create({
  head: { backgroundColor: C.soft, borderRadius: R.xl, overflow: 'hidden', marginBottom: SP.lg, borderWidth: 1, borderColor: C.border },
  // Scaled up a little so the blur's soft edges fall outside the header.
  backdrop: { transform: [{ scale: 1.2 }] },
  banner: { width: '100%', aspectRatio: BANNER_RATIO },
  // 1px past the banner's bottom, so rounding can never leave a thin line of the sharp banner showing.
  fade: { position: 'absolute', top: 0, left: 0, right: 0, bottom: -1 },
  // No banner: room above the picture, with the app's decorative ring. The color comes from the header's wash.
  plain: { height: AVATAR },
  ring: { position: 'absolute', top: -60, right: -50, width: 180, height: 180, borderRadius: 90, borderWidth: 26, borderColor: 'rgba(255,255,255,0.22)' },
  topRow: { position: 'absolute', top: SP.md, left: SP.md, right: SP.md, flexDirection: 'row', justifyContent: 'space-between' },
  round: { width: ROUND, height: ROUND, borderRadius: ROUND / 2, alignItems: 'center', justifyContent: 'center' },
  roundOnPhoto: { backgroundColor: 'rgba(0,0,0,0.28)' },
  roundOnBand: { backgroundColor: 'rgba(255,255,255,0.45)' },
  // Starts right where the banner ends; only the picture reaches up over it.
  body: { alignItems: 'center', gap: SP.sm, paddingHorizontal: SP.lg, paddingBottom: SP.xxl },
  avatar: { padding: RING, borderRadius: (AVATAR + RING * 2) / 2, backgroundColor: '#fff', marginTop: -(AVATAR / 2 + RING) },
  name: { color: C.navy, fontSize: TYPE.h2, fontWeight: '700', fontFamily: SERIF, letterSpacing: -0.3, textAlign: 'center' },
  full: { color: C.muted, textAlign: 'center' },
});
