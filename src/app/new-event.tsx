import React, { useRef, useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, View } from 'react-native';
import { Text } from '../lib/Text';
import { Ionicons } from '@expo/vector-icons';
import { router, useLocalSearchParams } from 'expo-router';
import { C, FIELD, PAD, PRESSED, R, SP, TYPE } from '../lib/theme';
import { useStore } from '../lib/store';
import { Button, Input, Label, Screen, Segmented, SwitchRow, TopBar } from '../lib/ui';
import { DateTimeField } from '../lib/DateTimeField';
import { MenuSheet } from '../lib/MenuSheet';
import { useUnsavedGuard } from '../lib/useUnsavedGuard';
import { fmtRange, fmtShort, fmtTime, parseDate, timeToDate, toDateStr, toTimeStr } from '../lib/date';
import { Announcement, Audience, EventItem, EventTag } from '../lib/types';
import { checkDay } from '../lib/conflicts';
import { HOLIDAY_LABEL } from '../lib/holidays';

const AUD: Audience[] = ['All students', 'Members'];
const TAGS = ['Active', 'Postponed', 'Cancelled'] as const;
const tagOf = (t: (typeof TAGS)[number]): EventTag => (t === 'Active' ? 'none' : (t.toLowerCase() as EventTag));

export default function NewEvent() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  const { officer, admin, orgs, orgById, events, saveEvent } = useStore();
  const existing = id ? events.find((e) => e.id === id) : undefined;

  // Officers always post for their own group. Admins choose any group; an existing event keeps its group.
  const [orgId, setOrgId] = useState<string | undefined>(existing?.orgId ?? officer?.orgId);
  const [pickOrg, setPickOrg] = useState(false);

  const [title, setTitle] = useState(existing?.title ?? '');
  const [date, setDate] = useState<Date | null>(existing ? parseDate(existing.date) : null);
  const [start, setStart] = useState<Date | null>(existing ? timeToDate(existing.start) : null);
  const [end, setEnd] = useState<Date | null>(existing?.end ? timeToDate(existing.end) : null);
  const [venue, setVenue] = useState(existing?.venue ?? '');
  const [audience, setAudience] = useState<Audience>(existing?.audience ?? 'All students');
  const [body, setBody] = useState(existing?.body ?? '');
  const [alsoPost, setAlsoPost] = useState(false);
  const [busy, setBusy] = useState(false);
  const savingRef = useRef(false);
  // Fixed when the form opens, so saving twice rewrites the same event instead of making a second one.
  const [newId] = useState(() => `e_${Date.now()}`);
  const [newLinkId] = useState(() => `a_${Date.now()}`);
  const [tag, setTag] = useState<(typeof TAGS)[number]>(existing?.tag === 'cancelled' ? 'Cancelled' : existing?.tag === 'postponed' ? 'Postponed' : 'Active');

  const snap = () => JSON.stringify([orgId, title, date?.toISOString(), start?.toISOString(), end?.toISOString(), venue, audience, body, alsoPost, tag]);
  const [initial] = useState(snap); // form contents when it opened
  const dirty = snap() !== initial;

  // Overlaps are allowed; officers just get a heads-up. Only end-before-start is blocked.
  const endErr = start && end && toTimeStr(end) <= toTimeStr(start) ? 'End time must be after the start.' : '';
  const ready = !!orgId && title.trim() !== '' && !!date && !!start && !endErr;
  const canLink = !existing?.announcementId;
  const day = date ? checkDay(events, toDateStr(date), start ? toTimeStr(start) : undefined, end && !endErr ? toTimeStr(end) : undefined, existing?.id) : null;

  const persist = async (asDraft: boolean) => {
    if (!orgId || !date || !start || endErr) return false;
    const now = new Date().toISOString();
    const publishing = !asDraft;
    const linkedId = publishing && alsoPost && canLink ? newLinkId : existing?.announcementId;
    const e: EventItem = {
      id: existing?.id ?? newId,
      orgId,
      title: title.trim(), date: toDateStr(date), start: toTimeStr(start), end: end ? toTimeStr(end) : undefined,
      venue: venue.trim(), audience, body: body.trim(),
      status: asDraft ? 'draft' : 'published',
      tag: tagOf(tag),
      createdAt: existing?.createdAt ?? now,
      announcementId: linkedId,
    };
    // "Also post an announcement" creates a linked announcement in the feed
    const linked: Announcement | undefined = publishing && alsoPost && canLink ? {
      id: linkedId!, orgId, title: e.title,
      body: `${fmtShort(e.date)} · ${fmtTime(e.start)}${e.venue ? ` · ${e.venue}` : ''}${e.body ? `\n\n${e.body}` : ''}`,
      category: 'Announcement', eventId: e.id, pinned: false, status: 'published', createdAt: now,
    } : undefined;
    return saveEvent(e, linked, asDraft ? 'Draft saved.' : existing ? 'Event updated.' : 'Event posted.');
  };

  const allowRef = useUnsavedGuard(dirty, () => persist(true), !existing || existing.status === 'draft');
  // One save per tap: a second tap while saving is ignored, so a post can't go out twice
  // (and a second router.back() can't pop past the home screen).
  const finish = async (asDraft: boolean) => {
    if (savingRef.current) return;
    savingRef.current = true;
    setBusy(true);
    if (await persist(asDraft)) {
      allowRef.current = true;
      if (router.canGoBack()) router.back();
      else router.replace('/');
      return;
    }
    savingRef.current = false;
    setBusy(false);
  };
  const draftable = !!orgId && title.trim() !== '' && !!date && !!start && !endErr; // drafts still need the 3 basics + valid end

  return (
    <Screen edges={['top', 'bottom']}>
      <TopBar title={existing ? 'Edit event' : 'New event'} icon="close" />
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1 }}>
        <ScrollView contentContainerStyle={{ padding: PAD, paddingBottom: 32 }} keyboardShouldPersistTaps="handled">
          {admin ? (
            <>
              <Label>Post as</Label>
              <Pressable
                accessibilityRole="button" accessibilityState={{ disabled: !!existing }} disabled={!!existing} onPress={() => setPickOrg(true)}
                style={({ pressed }) => [{ ...FIELD, paddingHorizontal: 14, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 16 }, pressed && PRESSED]}
              >
                <Text style={{ fontSize: 16, color: orgId ? C.text : C.muted }}>{orgId ? orgById(orgId).name : 'Choose a group'}</Text>
                {existing ? null : <Ionicons name="chevron-down" size={20} color={C.muted} />}
              </Pressable>
            </>
          ) : null}
          <Input label="Title" value={title} onChangeText={setTitle} placeholder="Event name" />
          <DateTimeField label="Date" mode="date" value={date} onChange={setDate} />
          <View style={{ flexDirection: 'row', gap: 12 }}>
            <View style={{ flex: 1 }}><DateTimeField label="Start time" mode="time" value={start} onChange={setStart} /></View>
            <View style={{ flex: 1 }}><DateTimeField label="End time (optional)" mode="time" value={end} onChange={setEnd} error={endErr} /></View>
          </View>
          {day && (day.clashes.length || day.holidays.length) ? <DayNote day={day} mineId={orgId} orgName={(id) => orgById(id).name} /> : null}
          <Input label="Venue" value={venue} onChangeText={setVenue} placeholder="Where is it?" />

          <Label>Audience</Label>
          <View style={{ marginBottom: 16 }}><Segmented options={AUD} value={audience} onChange={setAudience} /></View>

          <Input label="Details" multiline value={body} onChangeText={setBody} placeholder="Anything students should know" />

          {existing ? (
            <>
              <Label>Status</Label>
              <View style={{ marginBottom: 16 }}><Segmented options={TAGS} value={tag} onChange={setTag} /></View>
            </>
          ) : null}

          {canLink ? <SwitchRow label="Also post an announcement" value={alsoPost} onChange={setAlsoPost} /> : null}

          <View style={{ gap: 12, marginTop: 16 }}>
            <Button title={busy ? 'Saving…' : existing && existing.status === 'published' ? 'Save changes' : 'Publish'} disabled={!ready || busy} onPress={() => finish(false)} />
            {!existing || existing.status === 'draft' ? <Button title="Save draft" variant="ghost" disabled={!draftable || busy} onPress={() => finish(true)} /> : null}
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
      <MenuSheet
        visible={pickOrg} onClose={() => setPickOrg(false)} title="Post as"
        items={orgs.map((o) => ({ label: o.name, onPress: () => setOrgId(o.id) }))}
      />
    </Screen>
  );
}

/** Heads-up under the date fields: holidays and other groups' events that day. Never blocks publishing. */
function DayNote({ day, mineId, orgName }: { day: ReturnType<typeof checkDay>; mineId?: string; orgName: (id: string) => string }) {
  const overlapping = day.clashes.filter((c) => c.overlaps).length;
  const head = overlapping
    ? `${overlapping} event${overlapping > 1 ? 's' : ''} at the same time`
    : day.clashes.length
      ? `${day.clashes.length} other event${day.clashes.length > 1 ? 's' : ''} this day`
      : 'Holiday';
  return (
    <View
      accessibilityRole="alert"
      style={{ backgroundColor: C.warnSoft, borderRadius: R.md, padding: SP.md, marginBottom: SP.lg, gap: SP.xs }}
    >
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: SP.sm }}>
        <Ionicons name={overlapping ? 'alert-circle-outline' : 'calendar-outline'} size={18} color={C.navy} />
        <Text style={{ fontWeight: '700', color: C.navy, flex: 1 }}>{head}</Text>
      </View>
      {day.holidays.map((h) => (
        <Text key={h.name} style={{ color: C.text, fontSize: TYPE.small }}>
          {h.name} · {HOLIDAY_LABEL[h.kind]}
        </Text>
      ))}
      {day.clashes.slice(0, 4).map(({ event: e, overlaps }) => (
        <Text key={e.id} style={{ color: C.text, fontSize: TYPE.small }}>
          <Text style={{ fontWeight: '700' }}>{e.orgId === mineId ? 'Yours' : orgName(e.orgId)}</Text>
          {` · ${e.title} · ${fmtRange(e.start, e.end)}`}
          {overlaps ? <Text style={{ color: C.danger, fontWeight: '700' }}> · overlaps</Text> : null}
        </Text>
      ))}
      {day.clashes.length > 4 ? <Text style={{ color: C.muted, fontSize: TYPE.small }}>+{day.clashes.length - 4} more</Text> : null}
      {day.clashes.length ? <Text style={{ color: C.muted, fontSize: TYPE.caption }}>You can still publish. This is just a heads-up.</Text> : null}
    </View>
  );
}
