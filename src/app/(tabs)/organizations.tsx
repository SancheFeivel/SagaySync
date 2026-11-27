import React from 'react';
import { FlatList, Pressable, StyleSheet, View } from 'react-native';
import { Text } from '../../lib/Text';
import { C, CARD, PAD, PRESSED, R, SERIF, SP, TYPE } from '../../lib/theme';
import { useStore } from '../../lib/store';
import { FadeIn, Gate, Monogram, PageTitle, Screen } from '../../lib/ui';
import { openOrg } from '../../lib/nav';
import { Org } from '../../lib/types';
import { orgSurface, useOrgTone } from '../../lib/orgTone';

// Every card is the same size: the name takes one line and the description always reserves
// room for DESC_LINES lines, so a short (or empty) description doesn't make a card shorter.
const DESC_LINES = 3;
const DESC_LINE_HEIGHT = 20;

// An odd number of groups gets an invisible filler cell, so the last card keeps its
// half width instead of stretching across the whole row.
const FILLER = { id: '__filler' } as const;
type Cell = Org | typeof FILLER;

function GroupCard({ org, n }: { org: Org; n: number }) {
  const tone = useOrgTone(org);
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={`${org.name}${n > 0 ? `, ${n} new` : ''}`} onPress={() => openOrg(org.id)} style={({ pressed }) => [s.card, orgSurface(tone), pressed && PRESSED]}>
      {n > 0 ? <View style={s.badge}><Text style={s.badgeT}>{n} new</Text></View> : null}
      <Monogram org={org} size={52} />
      <Text style={s.name} numberOfLines={1}>{org.name}</Text>
      <Text style={s.desc} numberOfLines={DESC_LINES}>{org.description}</Text>
    </Pressable>
  );
}

export default function OrganizationsTab() {
  const { orgs, newCount } = useStore();
  const cells: Cell[] = orgs.length % 2 ? [...orgs, FILLER] : orgs;
  return (
    <Screen>
      <Gate>
        <FlatList
          data={cells} numColumns={2} keyExtractor={(o) => o.id}
          contentContainerStyle={{ padding: PAD }} columnWrapperStyle={{ gap: 12 }}
          ListHeaderComponent={<PageTitle>Groups</PageTitle>}
          renderItem={({ item, index }) => {
            if (!('name' in item)) return <View style={{ flex: 1 }} importantForAccessibility="no-hide-descendants" />;
            return (
              <View style={{ flex: 1, marginBottom: 12 }}>
                <FadeIn index={index}><GroupCard org={item} n={newCount(item.id)} /></FadeIn>
              </View>
            );
          }}
        />
      </Gate>
    </Screen>
  );
}

const s = StyleSheet.create({
  card: { ...CARD, padding: SP.lg, gap: SP.sm, overflow: 'hidden' },
  name: { fontSize: TYPE.title, fontWeight: '700', color: C.text, marginTop: SP.sm, fontFamily: SERIF },
  desc: { color: C.muted, fontSize: TYPE.small, lineHeight: DESC_LINE_HEIGHT, minHeight: DESC_LINES * DESC_LINE_HEIGHT },
  badge: { position: 'absolute', top: SP.md, right: SP.md, backgroundColor: C.yellow, paddingHorizontal: SP.sm, paddingVertical: SP.xs, borderRadius: R.pill, zIndex: 1 },
  badgeT: { color: C.navy, fontWeight: '800', fontSize: TYPE.caption },
});
