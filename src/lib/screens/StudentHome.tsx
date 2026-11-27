import React, { useMemo, useState } from 'react';
import { FlatList, Pressable, RefreshControl, ScrollView, StyleSheet, View, useWindowDimensions } from 'react-native';
import { Text } from '../Text';
import { Ionicons } from '@expo/vector-icons';
import { Image } from 'expo-image';
import { router } from 'expo-router';
import { C, CONTENT_MAX, EYEBROW, ICON, MIN_TAP, PAD, PFP, PRESSED, R, SECTION, SERIF, SHADOW, SP, TYPE } from '../theme';
import { NEUTRAL, useOrgTone, type Tone } from '../orgTone';
import { withAlpha } from '../color';
import { postTime, useStore } from '../store';
import { Eyebrow, Empty, FadeIn, Gate, LastUpdated, LinkButton, Monogram, Pill, Screen } from '../ui';
import { AnnouncementRow, EventCard, EventTagView, preview } from '../cards';
import { openAnnouncement, openEvent } from '../nav';
import { DOW, MONTHS, fmtHeaderDate, fmtRange, fmtShort, fmtStamp, parseDate } from '../date';
import { AppHeader, HeaderIconButton } from '../AppHeader';
import { Announcement, EventItem, Org } from '../types';

const PAGE = 5;

// Pinned card height: padding, gaps and the perforation stay fixed; the text part grows with the
// phone's font size so "Largest" text doesn't clip. Sized for: group line, 2-line title, 2-line body,
// and the one-line stub at the bottom.
const PIN_CHROME = 85;
const PIN_TEXT = 140;
const PIN_GAP = SP.md;
// With several pins, this much of the next card peeks in from the right.
const PIN_PEEK = 28;

// Vertical rhythm: every section's label sits SECTION below the section above it and SP.md above its
// own content. Section heads are as tall as the "See all" link's tap area (44) with the label centered
// in it, so a head has HEAD_INSET of empty space above and below its ~16-tall label; the margins below
// take that off, so the gaps you see match SECTION and SP.md.
const HEAD_INSET = (MIN_TAP - 16) / 2;
// Room kept under the cards in the side-scrolling rows, so the row's edge doesn't cut their shadow off.
// Event cards already carry this as their bottom margin (SP.md in cards.tsx).
const SHADOW_ROOM = SP.md;

// Text on the navy card. All pass WCAG AA on navy: 0.85 → 11.3:1, 0.72 → 8.5:1, 0.6 → 6.4:1.
const ON_NAVY = { strong: 'rgba(255,255,255,0.85)', body: 'rgba(255,255,255,0.72)', faint: 'rgba(255,255,255,0.6)' };

/**
 * The navy card with the group's color washed in from the top-left corner, the same 160° fade the
 * white cards use (orgSurface), so the pinned card shows its group at a glance too.
 */
const pinSurface = (t: Tone) =>
  t === NEUTRAL ? {} : { backgroundImage: `linear-gradient(160deg, ${withAlpha(t.ink, 0.45)} 0%, ${C.navy} 50%)` };

/**
 * The shell from the app icon (same paths, in white: assets/images/shell-mark.svg), drawn faintly
 * behind the card's text, tilted to the left; only its bottom tip runs under the dashed line. Decorative only.
 */
const SHELL_W = 170;
const SHELL_H = Math.round((SHELL_W * 302) / 352); // the SVG's aspect ratio
const SHELL_SRC = require('../../../assets/images/shell-mark.svg');
function ShellMark() {
  return (
    <Image
      source={SHELL_SRC} contentFit="contain" accessible={false}
      style={s.shell}
    />
  );
}

/** A dashed line that also draws on Android (a one-sided dashed border doesn't). */
function Perforation() {
  return (
    <View style={s.perf}>
      <View style={s.perfClip}><View style={s.perfLine} /></View>
    </View>
  );
}

/**
 * Card in the pinned carousel: a navy notice with a ticket stub, with a wash of the group's color
 * like the feed and event cards. The top holds the group, title and
 * a 2-line body; below a dashed line, the stub holds the linked event's date and place, or when it was posted. Every
 * pinned card has the same fixed height, so Home stays short enough for the first announcement to
 * show without scrolling. The group's picture is the same as in the feed rows (size, ring, gap to the name).
 */
function PinnedCard({ a, org, ev, width, height }: {
  a: Announcement; org: Org; ev?: EventItem; width: number; height: number;
}) {
  const d = ev ? parseDate(ev.date) : null;
  // "Wed · 1:00 PM – 4:00 PM · AVR", next to a "DEC 2" chip.
  const evLine = ev && d ? [DOW[d.getDay()], fmtRange(ev.start, ev.end), ev.venue].filter(Boolean).join(' · ') : '';
  const chip = d ? `${MONTHS[d.getMonth()].slice(0, 3).toUpperCase()} ${d.getDate()}` : '';
  const cat = a.category !== 'Announcement' ? ` · ${a.category}` : '';
  const tone = useOrgTone(org);
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`Pinned: ${a.title}, ${org.name}${ev ? `, ${fmtShort(ev.date)}, ${fmtRange(ev.start, ev.end)}${ev.venue ? `, ${ev.venue}` : ''}${ev.tag !== 'none' ? `, ${ev.tag}` : ''}` : ''}`}
      onPress={() => openAnnouncement(a.id)}
      style={({ pressed }) => [s.pinned, pinSurface(tone), { width, height }, pressed && PRESSED]}
    >
      <View style={s.pinTop}>
        <ShellMark />
        <View style={s.pinHead}>
          <Monogram org={org} size={PFP} />
          <Text style={s.pinOrg} numberOfLines={1}>{org.name}{cat}</Text>
        </View>
        <Text style={s.pinnedTitle} numberOfLines={2}>{a.title}</Text>
        <Text style={s.pinnedBody} numberOfLines={2}>{preview(a.body)}</Text>
      </View>
      <Perforation />
      <View style={s.pinStub}>
        {ev ? (
          <>
            <View style={s.chip}><Text style={s.chipT}>{chip}</Text></View>
            <Text style={[s.stubT, ev.tag === 'cancelled' && { color: ON_NAVY.faint }]} numberOfLines={1}>{evLine}</Text>
            <EventTagView e={ev} />
          </>
        ) : (
          <>
            <Text style={[s.stubT, s.stubMuted]} numberOfLines={1}>Posted {fmtStamp(postTime(a))}</Text>
            <Text style={s.readT}>Read</Text>
            <Ionicons name="arrow-forward" size={ICON.sm} color={C.yellow} />
          </>
        )}
      </View>
    </Pressable>
  );
}

export default function StudentHome() {
  const { feed, upcoming, liveEvents, orgs, orgById, follows, refresh } = useStore();
  const [filter, setFilter] = useState('all');
  const [count, setCount] = useState(PAGE);
  const [refreshing, setRefreshing] = useState(false);

  const f = filter === 'following' && follows.length === 0 ? 'all' : filter;
  const { width, fontScale } = useWindowDimensions();
  const [pinIdx, setPinIdx] = useState(0);
  // One pin per org (enforced on save), newest first. Hidden when there are none.
  const pinned = useMemo(() => feed.filter((a) => a.pinned), [feed]);
  // Sized to the content column, not the window, so on a tablet the card stays inside the column.
  const colW = Math.min(width, CONTENT_MAX) - PAD * 2;
  const pinW = pinned.length > 1 ? colW - PIN_PEEK : colW;
  const pinH = Math.round(PIN_CHROME + PIN_TEXT * Math.max(1, fontScale));

  // Under All, pinned posts live only in the carousel. Under a group or Following they stay in the list
  // (with their pin icon), so a group whose only post is pinned never shows "Nothing posted yet."
  const list = useMemo(
    () => feed.filter((a) => (f === 'all' ? !a.pinned : f === 'following' ? follows.includes(a.orgId) : a.orgId === f)),
    [feed, f, follows],
  );
  const shown = list.slice(0, count);
  // NEXT only for an event going ahead as planned; `upcoming` already leaves out events that are over.
  const nextIdx = upcoming.findIndex((e) => e.tag === 'none');

  const pick = (id: string) => { setFilter(id); setCount(PAGE); };
  const onRefresh = async () => { setRefreshing(true); await refresh(); setRefreshing(false); };

  const header = (
    <View>
      <Text style={s.dateLine}>{fmtHeaderDate()}</Text>
      {pinned.length > 0 ? (
        // Coming up sits closer than SECTION (24 under the card), so it stays high on the screen. The dots
        // are small and read as part of the card, so the gap after them is shorter still (16).
        <View style={{ marginBottom: (pinned.length > 1 ? SP.lg : SP.xxl - SHADOW_ROOM) - HEAD_INSET }}>
          <FlatList
            horizontal data={pinned} keyExtractor={(a) => a.id}
            showsHorizontalScrollIndicator={false}
            style={s.bleed} contentContainerStyle={[s.bleedPad, s.pinRow]}
            snapToInterval={pinW + PIN_GAP} decelerationRate="fast" disableIntervalMomentum
            ItemSeparatorComponent={() => <View style={{ width: PIN_GAP }} />}
            onMomentumScrollEnd={(e) => setPinIdx(Math.round(e.nativeEvent.contentOffset.x / (pinW + PIN_GAP)))}
            renderItem={({ item }) => (
              // If the announcement is linked to an event, show that event's details right on the card.
              <PinnedCard
                a={item} org={orgById(item.orgId)} width={pinW}
                ev={item.eventId ? liveEvents.find((e) => e.id === item.eventId) : undefined}
                height={pinH}
              />
            )}
          />
          {pinned.length > 1 ? (
            <View style={s.dots} accessibilityLabel={`Pinned ${Math.min(pinIdx, pinned.length - 1) + 1} of ${pinned.length}`}>
              {pinned.map((p, i) => <View key={p.id} style={[s.dot, i === Math.min(pinIdx, pinned.length - 1) && s.dotOn]} />)}
            </View>
          ) : null}
        </View>
      ) : null}

      {upcoming.length === 0 ? (
        // No events: one quiet line instead of a big empty box, so the feed moves up.
        <View style={[s.head, { marginBottom: SECTION - HEAD_INSET * 2 }]}>
          <Text style={s.noEvents}>No upcoming events</Text>
          <LinkButton title="See calendar" onPress={() => router.navigate('/calendar')} style={s.headLink} />
        </View>
      ) : (
        <View style={{ marginBottom: SECTION - SHADOW_ROOM - HEAD_INSET }}>
          <View style={s.head}>
            <Eyebrow>Coming up</Eyebrow>
            <LinkButton title="See all" onPress={() => router.navigate('/calendar')} style={s.headLink} />
          </View>
          <FlatList
            horizontal showsHorizontalScrollIndicator={false} data={upcoming.slice(0, 6)} keyExtractor={(e) => e.id}
            style={s.bleed} contentContainerStyle={s.bleedPad}
            renderItem={({ item, index }) => (
              <EventCard e={item} org={orgById(item.orgId)} next={index === nextIdx} onPress={() => openEvent(item.id)} />
            )}
          />
        </View>
      )}

      <View style={s.head}><Eyebrow>Latest announcements</Eyebrow></View>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={[s.bleed, { marginBottom: SP.md }]} contentContainerStyle={[s.bleedPad, s.pillRow]}>
        <Pill label="All" active={f === 'all'} onPress={() => pick('all')} />
        {follows.length > 0 ? <Pill label="Following" active={f === 'following'} onPress={() => pick('following')} /> : null}
        {orgs.map((o) => <Pill key={o.id} label={o.name} active={f === o.id} onPress={() => pick(o.id)} />)}
      </ScrollView>
    </View>
  );

  return (
    <Screen edges={[]}>
      <AppHeader
        right={<HeaderIconButton name="search" label="Search" onPress={() => router.push('/search')} />}
      />
      <LastUpdated />
      <Gate>
        <FlatList
          data={shown} keyExtractor={(a) => a.id}
          contentContainerStyle={{ padding: PAD, paddingBottom: SP.xxxl }}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={C.navy} />}
          ListHeaderComponent={header}
          renderItem={({ item, index }) => (
            <FadeIn index={index}>
              <AnnouncementRow a={item} org={orgById(item.orgId)} onPress={() => openAnnouncement(item.id)} />
            </FadeIn>
          )}
          onEndReached={() => count < list.length && setCount((c) => c + PAGE)}
          onEndReachedThreshold={0.4}
          ListEmptyComponent={
            f === 'all' ? <Empty icon="megaphone-outline" text="No announcements yet." />
              : f === 'following' ? <Empty icon="people-outline" text="Nothing from the groups you follow yet." actionLabel="Browse groups" onAction={() => router.navigate('/organizations')} />
              : <Empty icon="megaphone-outline" text="Nothing posted yet." />
          }
          ListFooterComponent={list.length > 0 && shown.length >= list.length ? <Text style={s.caught}>You’re all caught up.</Text> : undefined}
        />
      </Gate>
    </Screen>
  );
}

const s = StyleSheet.create({
  // Horizontal rows sit inside the list's side padding; cancel it so they scroll edge to edge, then pad the content back.
  bleed: { marginHorizontal: -PAD },
  bleedPad: { paddingHorizontal: PAD },
  pinRow: { alignItems: 'flex-start', paddingBottom: SHADOW_ROOM },
  // The pills' round ends make them look further left than the cards' straight edges; nudge them in.
  pillRow: { paddingLeft: PAD + SP.xs },
  // No top margin: the pinned row's shadow room already spaces the dots SP.md below the card.
  dots: { flexDirection: 'row', justifyContent: 'center', gap: SP.sm },
  dot: { width: 6, height: 6, borderRadius: 3, backgroundColor: C.border },
  dotOn: { width: 18, backgroundColor: C.navy },
  // The navy notice. No border: the navy is the edge. A deeper shadow than CARD so it sits above the white cards.
  // The group's color wash is added on top by pinSurface.
  pinned: { backgroundColor: C.navy, borderRadius: R.xl, ...SHADOW, shadowOpacity: 0.18 },
  // Clips the shell to the top part, so the stub below stays clean.
  pinTop: { flex: 1, overflow: 'hidden', borderTopLeftRadius: R.xl, borderTopRightRadius: R.xl, paddingHorizontal: SP.xl, paddingTop: 18, paddingBottom: 14 },
  shell: { position: 'absolute', width: SHELL_W, height: SHELL_H, right: 8, bottom: -14, opacity: 0.09, transform: [{ rotate: '-20deg' }] },
  // Pulled a little left of the card's text column, so the picture sits closer to the card's edge.
  pinHead: { flexDirection: 'row', alignItems: 'center', gap: SP.sm, minHeight: PFP, marginLeft: -SP.xs },
  pinOrg: { flex: 1, color: ON_NAVY.strong, fontWeight: '700', fontSize: TYPE.small, letterSpacing: 0.2 },
  pinnedTitle: { color: '#fff', fontSize: TYPE.h3, lineHeight: 27, fontWeight: '700', fontFamily: SERIF, letterSpacing: -0.3, marginTop: SP.sm },
  pinnedBody: { color: ON_NAVY.body, fontSize: TYPE.small, lineHeight: 20, marginTop: SP.xs },
  // Dashed line between the notice and its stub.
  perf: { height: 1, marginHorizontal: SP.xl },
  perfClip: { height: 1.5, overflow: 'hidden' },
  perfLine: { height: 4, borderWidth: 1.5, borderStyle: 'dashed', borderColor: 'rgba(255,255,255,0.22)', borderRadius: 1 },
  pinStub: { flexDirection: 'row', alignItems: 'center', gap: SP.sm, paddingHorizontal: SP.xl, minHeight: 46 },
  chip: { backgroundColor: 'rgba(255,255,255,0.12)', borderRadius: R.sm, paddingHorizontal: SP.sm, paddingVertical: SP.xs },
  chipT: { color: '#fff', fontWeight: '700', fontSize: TYPE.caption, letterSpacing: 0.8 },
  stubT: { flex: 1, color: ON_NAVY.strong, fontSize: TYPE.small, fontWeight: '600' },
  stubMuted: { color: ON_NAVY.faint, fontWeight: '400' },
  readT: { color: '#fff', fontWeight: '700', fontSize: TYPE.small },
  // One quiet line so the pinned card is the first thing the eye lands on.
  dateLine: { ...EYEBROW, color: C.muted, marginBottom: SP.md },
  noEvents: { color: C.muted, fontSize: TYPE.small },
  // A section's label (and its link). See HEAD_INSET for why the bottom margin is less than SP.md.
  head: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', minHeight: MIN_TAP, marginBottom: SP.md - HEAD_INSET },
  // The link has SP.xs of padding; pull it out so its text lines up with the cards' right edge.
  headLink: { marginRight: -SP.xs },
  caught: { textAlign: 'center', color: C.muted, paddingVertical: SP.xl },
});
