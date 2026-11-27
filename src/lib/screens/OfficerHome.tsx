import React, { useState } from 'react';
import { Alert, FlatList, Pressable, RefreshControl, ScrollView, StyleSheet, View } from 'react-native';
import { Text } from '../Text';
import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { C, CARD, ICON, PAD, PRESSED, R, SECTION, SERIF, SP, TYPE } from '../theme';
import { isLive, useStore } from '../store';
import { Eyebrow, Empty, FadeIn, Gate, Monogram, Pill, Screen, Tag } from '../ui';
import { EventTagView, ManageRow } from '../cards';
import { orgSurface, useOrgTone } from '../orgTone';
import { MenuSheet, MenuItem } from '../MenuSheet';
import { openAnnouncement, openEvent } from '../nav';
import { Announcement, EventItem } from '../types';
import { fmtShort, fmtStamp, fmtTime } from '../date';
import { AppHeader } from '../AppHeader';

type Item = { kind: 'announcement'; a: Announcement; at: string } | { kind: 'event'; e: EventItem; at: string };
type St = 'Published' | 'Scheduled' | 'Draft';
const FILTERS = ['All', 'Published', 'Scheduled', 'Drafts'] as const;

function statusOf(it: Item): { st: St; note?: string } {
  if (it.kind === 'event') return { st: it.e.status === 'draft' ? 'Draft' : 'Published' };
  const a = it.a;
  if (a.status === 'draft') return { st: 'Draft' };
  if (a.status === 'scheduled' && !isLive(a)) return { st: 'Scheduled', note: `Goes live ${fmtStamp(a.publishAt!)}` };
  return { st: 'Published' };
}

export default function OfficerHome() {
  const { officer, announcements, events, orgById, saveAnnouncement, saveEvent, deleteAnnouncement, deleteEvent, refresh } = useStore();
  const [filter, setFilter] = useState<(typeof FILTERS)[number]>('All');
  const [menu, setMenu] = useState<Item | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const org = orgById(officer!.orgId);
  const tone = useOrgTone(org);

  // officers only see their own group's posts here
  const items: Item[] = [
    ...announcements.filter((a) => a.orgId === org.id).map((a): Item => ({ kind: 'announcement', a, at: a.createdAt })),
    ...events.filter((e) => e.orgId === org.id).map((e): Item => ({ kind: 'event', e, at: e.createdAt })),
  ].sort((x, y) => y.at.localeCompare(x.at));
  const shown = items.filter((it) => {
    const { st } = statusOf(it);
    return filter === 'All' || (filter === 'Drafts' ? st === 'Draft' : st === filter);
  });

  const menuItems = (it: Item): MenuItem[] => {
    const id = it.kind === 'announcement' ? it.a.id : it.e.id;
    const out: MenuItem[] = [{
      label: 'Edit',
      onPress: () => router.push({ pathname: it.kind === 'announcement' ? '/new-announcement' : '/new-event', params: { id } }),
    }];
    if (statusOf(it).st === 'Published') {
      out.push({
        label: 'Unpublish',
        onPress: () => it.kind === 'announcement'
          ? saveAnnouncement({ ...it.a, status: 'draft', pinned: false, publishAt: undefined }, 'Moved to drafts.')
          : saveEvent({ ...it.e, status: 'draft' }, undefined, 'Moved to drafts.'),
      });
    }
    out.push({
      label: 'Delete', danger: true,
      onPress: () => Alert.alert('Delete this post?', 'This cannot be undone.', [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Delete', style: 'destructive', onPress: () => (it.kind === 'announcement' ? deleteAnnouncement(id) : deleteEvent(id)) },
      ]),
    });
    return out;
  };

  const header = (
    <View>
      {/* The group's look is theirs to manage, so it sits above their posts. */}
      <Pressable
        accessibilityRole="button" accessibilityLabel={`${org.name} picture and banner`}
        onPress={() => router.push({ pathname: '/group-look', params: { id: org.id } })}
        style={({ pressed }) => [s.look, orgSurface(tone), pressed && PRESSED]}
      >
        <Monogram org={org} size={44} />
        <View style={{ flex: 1 }}>
          <Text style={s.lookT}>Picture and banner</Text>
          <Text style={s.sub}>How {org.name} looks to students</Text>
        </View>
        <Ionicons name="chevron-forward" size={ICON.md} color={C.muted} />
      </Pressable>
      {/* The obvious way in for an officer seeing the app for the first time; the yellow + does the same. */}
      <View style={[s.share, orgSurface(tone)]}>
        <View style={{ gap: SP.xs }}>
          <Text style={s.shareT}>What are you sharing?</Text>
          <Text style={s.sub} numberOfLines={1}>Posts go out as {org.name}</Text>
        </View>
        <View style={{ flexDirection: 'row', gap: SP.md }}>
          {([
            { label: 'Announcement', hint: 'News and reminders', icon: 'megaphone-outline', to: '/new-announcement' },
            { label: 'Event', hint: 'Date, time and place', icon: 'calendar-outline', to: '/new-event' },
          ] as const).map((o) => (
            <Pressable
              key={o.label} accessibilityRole="button" accessibilityLabel={`New ${o.label.toLowerCase()}. ${o.hint}`}
              onPress={() => router.push(o.to)}
              style={({ pressed }) => [s.tile, { backgroundColor: tone.soft, borderColor: tone.line }, pressed && PRESSED]}
            >
              <View style={[s.tileIcon, { backgroundColor: C.card }]}>
                <Ionicons name={o.icon} size={ICON.md} color={tone.ink} />
              </View>
              <View style={{ gap: 2 }}>
                <Text style={[s.tileT, { color: tone.ink }]} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.75}>{o.label}</Text>
                <Text style={s.sub} numberOfLines={2}>{o.hint}</Text>
              </View>
            </Pressable>
          ))}
        </View>
      </View>
      <Eyebrow>Your posts</Eyebrow>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginVertical: SP.md, marginHorizontal: -PAD }} contentContainerStyle={{ paddingHorizontal: PAD }}>
        {FILTERS.map((f) => <Pill key={f} label={f} active={f === filter} onPress={() => setFilter(f)} />)}
      </ScrollView>
    </View>
  );

  return (
    <Screen edges={[]}>
      <AppHeader
        right={
          <View style={[s.chip, { backgroundColor: tone.soft, borderColor: tone.line }]}>
            <Ionicons name="person-circle-outline" size={ICON.sm} color={tone.ink} />
            <Text style={[s.chipT, { color: tone.ink }]} numberOfLines={1}>{org.name}</Text>
          </View>
        }
      />
      <Gate>
        <FlatList
          data={shown} keyExtractor={(it) => (it.kind === 'announcement' ? it.a.id : it.e.id)}
          contentContainerStyle={{ padding: 20, paddingBottom: 32 }}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={async () => { setRefreshing(true); await refresh(); setRefreshing(false); }} tintColor={C.navy} />}
          ListHeaderComponent={header}
          ListEmptyComponent={
            <Empty
              icon="create-outline"
              text={filter === 'All' ? 'Nothing here yet. Tap + below to post an announcement or event.' : filter === 'Drafts' ? 'No drafts.' : `No ${filter.toLowerCase()} posts.`}
            />
          }
          renderItem={({ item, index }) => {
            const { st, note } = statusOf(item);
            const title = item.kind === 'announcement' ? item.a.title : item.e.title;
            const sub = item.kind === 'event' ? `${fmtShort(item.e.date)} · ${fmtTime(item.e.start)}` : note;
            return (
              <FadeIn index={index}>
                <ManageRow
                  org={org} kind={item.kind} title={title} meta={sub}
                  label={`${title}, ${st}${item.kind === 'event' && item.e.tag !== 'none' ? `, ${item.e.tag}` : ''}`}
                  tags={<>
                    <Tag label={st.toUpperCase()} tone={st === 'Published' ? 'green' : st === 'Scheduled' ? 'yellow' : 'gray'} />
                    {item.kind === 'event' ? <EventTagView e={item.e} /> : null}
                  </>}
                  onPress={() => (item.kind === 'announcement' ? openAnnouncement(item.a.id) : openEvent(item.e.id))}
                  onMore={() => setMenu(item)}
                />
              </FadeIn>
            );
          }}
        />
      </Gate>
      <MenuSheet visible={!!menu} onClose={() => setMenu(null)} items={menu ? menuItems(menu) : []} />
    </Screen>
  );
}

const s = StyleSheet.create({
  chip: { flexDirection: 'row', gap: SP.sm, alignItems: 'center', backgroundColor: C.soft, borderWidth: 1, borderColor: C.border, paddingHorizontal: SP.md, minHeight: 40, borderRadius: R.pill },
  chipT: { fontWeight: '600', color: C.navy, flexShrink: 1 },
  sub: { color: C.muted, fontSize: TYPE.caption },
  look: { ...CARD, padding: SP.lg, marginBottom: SP.xl, flexDirection: 'row', alignItems: 'center', gap: SP.md },
  lookT: { fontWeight: '700', color: C.text },
  share: { ...CARD, padding: SP.lg, marginBottom: SECTION, gap: SP.md },
  shareT: { fontSize: TYPE.title, fontWeight: '700', color: C.navy, fontFamily: SERIF },
  tile: { flex: 1, minHeight: 112, padding: SP.md, borderRadius: R.md, borderWidth: 1, gap: SP.md, justifyContent: 'space-between' },
  tileIcon: { width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center' },
  tileT: { fontSize: TYPE.body, fontWeight: '700' },
});
