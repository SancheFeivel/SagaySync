import React, { useEffect, useState } from 'react';
import { Linking, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { Text } from '../../lib/Text';
import { router, useLocalSearchParams } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { C, CARD, PRESSED, SP } from '../../lib/theme';
import { postTime, useStore } from '../../lib/store';
import { Button, Empty, FadeIn, IconButton, LinkButton, Screen, Segmented } from '../../lib/ui';
import { GroupHeader } from '../../lib/GroupHeader';
import { AnnouncementRow, EventRow } from '../../lib/cards';
import { openAnnouncement, openEvent } from '../../lib/nav';
import { isOver } from '../../lib/date';

const TABS = ['Posts', 'Events', 'About'] as const;

export default function OrgProfile() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { orgs, feed, liveEvents, follows, toggleFollow, markSeen, admin, officer } = useStore();
  const [tab, setTab] = useState<(typeof TABS)[number]>('Posts');
  const [past, setPast] = useState(false);
  const org = orgs.find((o) => o.id === id);

  useEffect(() => { if (id) markSeen(id); }, [id, markSeen]); // clears the "new" badge

  if (!org) return <Screen><IconButton name="chevron-back" label="Back" onPress={() => router.back()} /><Empty text="This group is no longer available." /></Screen>;

  const following = follows.includes(org.id);
  // The group's own officers and school admins can change its picture and banner from here.
  const canEdit = !!admin || officer?.orgId === org.id;
  const posts = feed.filter((a) => a.orgId === org.id).sort((a, b) => Number(b.pinned) - Number(a.pinned) || postTime(b).localeCompare(postTime(a)));
  const mine = liveEvents.filter((e) => e.orgId === org.id);
  const evs = mine.filter((e) => past || !isOver(e));
  // NEXT goes to the first event that's still ahead and going ahead as planned (not cancelled or postponed).
  const nextId = mine.find((e) => !isOver(e) && e.tag === 'none')?.id;

  return (
    <Screen edges={['top']}>
      <ScrollView contentContainerStyle={{ padding: 20, paddingTop: 8, paddingBottom: 40 }}>
      <GroupHeader
        org={org}
        onEdit={canEdit ? () => router.push({ pathname: '/group-look', params: { id: org.id } }) : undefined}
        action={
          <Button
            title={following ? 'Following' : 'Follow'} variant={following ? 'ghost' : 'yellow'} icon={following ? 'checkmark' : 'add'}
            onPress={() => toggleFollow(org.id)} style={{ marginTop: 6, paddingHorizontal: 28, backgroundColor: following ? '#fff' : C.yellow }}
          />
        }
      />
        <View style={s.tabs}><Segmented plain options={TABS} value={tab} onChange={setTab} /></View>
        <View style={{ height: 16 }} />
        {tab === 'Posts' && (posts.length === 0 ? <Empty text="Nothing posted yet." /> : posts.map((a, i) => (
          <FadeIn key={a.id} index={i}><AnnouncementRow a={a} org={org} onPress={() => openAnnouncement(a.id)} /></FadeIn>
        )))}
        {tab === 'Events' && (
          <>
            <View style={{ alignItems: 'flex-end' }}><LinkButton title={past ? 'Hide past events' : 'Show past events'} onPress={() => setPast((p) => !p)} /></View>
            {evs.length === 0 ? <Empty text="Nothing posted yet." /> : evs.map((e, i) => (
              <FadeIn key={e.id} index={i}><EventRow e={e} org={org} mode="date" next={e.id === nextId} onPress={() => openEvent(e.id)} /></FadeIn>
            ))}
          </>
        )}
        {tab === 'About' && (
          <View style={s.about}>
            <Text style={{ color: C.text, lineHeight: 22 }}>{org.description}</Text>
            {([['Adviser', org.adviser], ['President', org.president], ['Office', org.office]] as const).map(([k, v]) => (
              <View key={k} style={s.kv}><Text style={s.k}>{k}</Text><Text style={s.v}>{v}</Text></View>
            ))}
            {/* Admins can leave the link empty when a group has no page. */}
            {org.facebook ? (
              <Pressable accessibilityRole="link" onPress={() => Linking.openURL(org.facebook)} style={({ pressed }) => [s.kv, { minHeight: 48 }, pressed && PRESSED]}>
                <Ionicons name="logo-facebook" size={20} color={C.navy2} />
                <Text style={{ color: C.navy2, fontWeight: '700' }}>Facebook page</Text>
              </Pressable>
            ) : null}
          </View>
        )}
      </ScrollView>
    </Screen>
  );
}

const s = StyleSheet.create({
  tabs: { ...CARD, padding: SP.xs },
  about: { ...CARD, padding: SP.lg, gap: SP.md },
  kv: { flexDirection: 'row', gap: SP.md, alignItems: 'center', justifyContent: 'flex-start' },
  k: { width: 90, color: C.muted, fontWeight: '700' },
  v: { color: C.text, flex: 1 },
});
