import React from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Text } from './Text';
import { Ionicons } from '@expo/vector-icons';
import { C, CARD, ICON, MIN_TAP, PFP, PRESSED, R, SERIF, SP, TYPE } from './theme';
import { Announcement, EventItem, Org } from './types';
import { Monogram, Tag, ring } from './ui';
import { fmtFull, fmtRange, fmtStamp, fmtTime, MONTHS, parseDate, DOW } from './date';
import { postTime } from './store';
import { orgSurface, useOrgTone, type Tone } from './orgTone';

/**
 * A post's text flattened to one paragraph for 2-line previews. Line breaks would otherwise use up the
 * preview's lines and leave a lone "…" (as in posts made with "Also post an announcement").
 * A blank line between paragraphs becomes " · ", a single line break a space.
 */
export const preview = (body: string) =>
  body.trim().replace(/\s*\n\s*\n\s*/g, ' · ').replace(/\s+/g, ' ');

export function EventTagView({ e }: { e: EventItem }) {
  if (e.tag === 'cancelled') return <Tag label="CANCELLED" tone="red" />;
  if (e.tag === 'postponed') return <Tag label="POSTPONED" tone="yellow" />;
  return null;
}

/** What a screen reader says for an event card or row, instead of reading every tag and icon. */
const eventLabel = (e: EventItem, org: Org) =>
  `${e.tag !== 'none' ? `${e.tag}: ` : ''}${e.title}, ${fmtFull(e.date)}, ${fmtRange(e.start, e.end)}, ${org.name}`;

/** Month and day in a small badge tinted with the group's color. `outline` adds a border matching the card's own outline. */
function DateBox({ date, tone, outline }: { date: string; tone: Tone; outline?: boolean }) {
  const d = parseDate(date);
  return (
    <View style={[s.dateBox, { backgroundColor: tone.soft }, outline && { borderWidth: 1.5, borderColor: tone.line }]}>
      <Text style={[s.dateMon, { color: tone.ink }]}>{MONTHS[d.getMonth()].slice(0, 3).toUpperCase()}</Text>
      <Text style={s.dateNum}>{d.getDate()}</Text>
    </View>
  );
}

export function AnnouncementRow({ a, org, onPress }: { a: Announcement; org: Org; onPress: () => void }) {
  const tone = useOrgTone(org);
  return (
    <Pressable
      accessibilityRole="button" accessibilityLabel={`${a.pinned ? 'Pinned: ' : ''}${a.category !== 'Announcement' ? `${a.category}: ` : ''}${a.title}, ${org.name}`}
      onPress={onPress} style={({ pressed }) => [s.card, orgSurface(tone), pressed && PRESSED]}
    >
      {/* Same picture size and gap as the pinned card on Home. */}
      <View style={{ flexDirection: 'row', gap: SP.sm, alignItems: 'center', marginBottom: SP.sm }}>
        <Monogram org={org} size={PFP} />
        <View style={{ flex: 1 }}>
          {/* The pin sits right after the group's name, not out on the card's right edge. */}
          <View style={s.orgLine}>
            <Text style={s.org} numberOfLines={1}>{org.name}</Text>
            {a.pinned ? <Ionicons name="pin" size={ICON.sm} color={C.muted} /> : null}
          </View>
          <Text style={s.meta}>{fmtStamp(postTime(a))}</Text>
        </View>
        {a.category !== 'Announcement' ? <Tag label={a.category.toUpperCase()} tone={a.category === 'Deadline' ? 'red' : 'gray'} /> : null}
      </View>
      <Text style={s.title}>{a.title}</Text>
      <Text style={s.body} numberOfLines={2}>{preview(a.body)}</Text>
    </Pressable>
  );
}

/** Horizontal card for "Coming up" on Home. */
export function EventCard({ e, org, next, onPress }: { e: EventItem; org: Org; next?: boolean; onPress: () => void }) {
  const tone = useOrgTone(org);
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={eventLabel(e, org)} onPress={onPress} style={({ pressed }) => [s.card, orgSurface(tone), { width: 230, marginRight: 12, minHeight: 130 }, next && { borderColor: ring(tone), borderWidth: 2 }, pressed && PRESSED]}>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start' }}>
        <DateBox date={e.date} tone={tone} outline />
        <View style={{ gap: 4, alignItems: 'flex-end' }}>
          {next ? <Tag label="NEXT" tone="yellow" /> : null}
          <EventTagView e={e} />
        </View>
      </View>
      <Text style={[s.title, { marginTop: SP.md }, e.tag === 'cancelled' && s.cancelled]} numberOfLines={2}>{e.title}</Text>
      <Text style={s.meta}>{org.name} · {fmtTime(e.start)}</Text>
    </Pressable>
  );
}

/** Row in a list of events. `date` mode leads with a big day number, `time` mode with the start time. */
export function EventRow({ e, org, mode, next, onPress }: { e: EventItem; org: Org; mode: 'date' | 'time'; next?: boolean; onPress: () => void }) {
  const d = parseDate(e.date);
  const tone = useOrgTone(org);
  // Calendar day view: same shape as a holiday card (bar, serif title, one meta line). The bar takes
  // the group's color, so events from different groups and holidays (gray bar) tell apart.
  if (mode === 'time') {
    return (
      <Pressable accessibilityRole="button" accessibilityLabel={eventLabel(e, org)} onPress={onPress} style={({ pressed }) => [s.line, orgSurface(tone), pressed && PRESSED]}>
        <View style={[s.lineBar, { backgroundColor: tone.ink }]} />
        <View style={{ flex: 1 }}>
          <Text style={[s.lineTitle, e.tag === 'cancelled' && s.cancelled]}>{e.title}</Text>
          <Text style={[s.meta, { marginTop: 2 }]}>{fmtRange(e.start, e.end)} · {org.name}</Text>
          {next || e.tag !== 'none' ? (
            <View style={{ flexDirection: 'row', gap: SP.sm, marginTop: SP.sm }}>
              {next ? <Tag label="NEXT" tone="yellow" /> : null}
              <EventTagView e={e} />
            </View>
          ) : null}
        </View>
      </Pressable>
    );
  }
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={eventLabel(e, org)} onPress={onPress} style={({ pressed }) => [s.card, orgSurface(tone), { flexDirection: 'row', gap: 12, alignItems: 'center', minHeight: MIN_TAP + 20 }, pressed && PRESSED]}>
      {mode === 'date' ? (
        <DateBox date={e.date} tone={tone} />
      ) : (
        <View style={{ width: 64 }}>
          <Text style={{ fontWeight: '700', color: C.navy }}>{fmtTime(e.start)}</Text>
        </View>
      )}
      <View style={{ flex: 1, gap: SP.xs }}>
        <Text style={[s.title, e.tag === 'cancelled' && s.cancelled]}>{e.title}</Text>
        <Text style={s.meta}>
          {mode === 'date' ? `${DOW[d.getDay()]} · ${fmtRange(e.start, e.end)}` : e.end ? `until ${fmtTime(e.end)}` : e.venue || ' '} · {org.name}
        </Text>
        <View style={{ flexDirection: 'row', gap: SP.sm, marginTop: SP.xs }}>
          {next ? <Tag label="NEXT" tone="yellow" /> : null}
          <EventTagView e={e} />
        </View>
      </View>
      <Ionicons name="chevron-forward" size={ICON.md} color={C.muted} />
    </Pressable>
  );
}

/**
 * A row in the officer and admin post lists: kind icon, status tags, title, a meta line, and a
 * "more" button. Tinted with the group's color like the student feed. `showGroup` adds the group's
 * small picture and name to the meta line, for lists that mix groups.
 */
export function ManageRow({ org, kind, tags, title, meta, showGroup, label, onPress, onMore }: {
  org: Org; kind: 'announcement' | 'event'; tags: React.ReactNode; title: string; meta?: string;
  showGroup?: boolean; label: string; onPress: () => void; onMore: () => void;
}) {
  const tone = useOrgTone(org);
  const line = [showGroup ? org.name : '', meta].filter(Boolean).join(' · ');
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={onPress} style={({ pressed }) => [s.manage, orgSurface(tone), pressed && PRESSED]}>
      <View style={{ flex: 1, gap: SP.xs }}>
        <View style={s.manageTop}>
          <Ionicons name={kind === 'announcement' ? 'megaphone-outline' : 'calendar-outline'} size={ICON.md} color={tone.ink} />
          {tags}
        </View>
        <Text style={s.title}>{title}</Text>
        {line ? (
          <View style={s.manageTop}>
            {showGroup ? <Monogram org={org} size={20} /> : null}
            <Text style={[s.meta, { flexShrink: 1 }]} numberOfLines={1}>{line}</Text>
          </View>
        ) : null}
      </View>
      <Pressable accessibilityRole="button" accessibilityLabel="Post options" hitSlop={4} onPress={onMore} style={({ pressed }) => [s.more, pressed && PRESSED]}>
        <Ionicons name="ellipsis-horizontal" size={ICON.lg} color={C.muted} />
      </Pressable>
    </Pressable>
  );
}

const s = StyleSheet.create({
  card: { ...CARD, padding: SP.lg, marginBottom: SP.md },
  manage: { ...CARD, padding: SP.lg, marginBottom: SP.md, flexDirection: 'row', alignItems: 'center' },
  manageTop: { flexDirection: 'row', gap: SP.sm, alignItems: 'center' },
  more: { width: MIN_TAP, height: MIN_TAP, alignItems: 'center', justifyContent: 'center' },
  orgLine: { flexDirection: 'row', alignItems: 'center', gap: SP.xs },
  org: { fontWeight: '700', color: C.text, flexShrink: 1 },
  meta: { color: C.muted, fontSize: TYPE.caption },
  line: { ...CARD, flexDirection: 'row', alignItems: 'center', gap: SP.md, padding: SP.lg, marginBottom: SP.md },
  lineBar: { width: 4, alignSelf: 'stretch', borderRadius: 2, backgroundColor: C.navy },
  lineTitle: { fontSize: TYPE.body, fontWeight: '700', color: C.text, fontFamily: SERIF },
  title: { fontSize: TYPE.title, fontWeight: '700', color: C.text, fontFamily: SERIF },
  // A cancelled event keeps its place in lists but steps back, so live events read first.
  cancelled: { color: C.muted },
  body: { color: C.muted, marginTop: SP.sm, lineHeight: 24 },
  // Soft badge, tinted like the group's letter badge.
  dateBox: { width: 54, height: 58, borderRadius: R.md, backgroundColor: C.soft, alignItems: 'center', justifyContent: 'center' },
  dateMon: { color: C.navy2, fontSize: TYPE.caption, fontWeight: '700', letterSpacing: 1.2 },
  dateNum: { color: C.navy, fontSize: TYPE.h3, fontWeight: '700', lineHeight: 26, fontFamily: SERIF },
});
