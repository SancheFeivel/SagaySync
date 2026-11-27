import React, { useRef, useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, View } from 'react-native';
import { Text } from '../lib/Text';
import { Ionicons } from '@expo/vector-icons';
import { router, useLocalSearchParams } from 'expo-router';
import { C, FIELD, PAD, PRESSED } from '../lib/theme';
import { isLive, useStore } from '../lib/store';
import { Button, Input, Label, Pill, Screen, Segmented, SwitchRow, TopBar } from '../lib/ui';
import { DateTimeField } from '../lib/DateTimeField';
import { MenuSheet } from '../lib/MenuSheet';
import { useUnsavedGuard } from '../lib/useUnsavedGuard';
import { fmtShort } from '../lib/date';
import { Announcement, Category } from '../lib/types';

const CATS: Category[] = ['Announcement', 'Reminder', 'Deadline'];

export default function NewAnnouncement() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  const { officer, admin, orgs, orgById, announcements, events, saveAnnouncement } = useStore();
  const existing = id ? announcements.find((a) => a.id === id) : undefined;
  // A scheduled post whose time has passed is already in the feed, so it edits like a published one.
  const alreadyLive = !!existing && isLive(existing);
  const canSchedule = !alreadyLive;

  // Officers always post for their own group. Admins choose any group; an existing post keeps its group.
  const [orgId, setOrgId] = useState<string | undefined>(existing?.orgId ?? officer?.orgId);
  const [pickOrg, setPickOrg] = useState(false);

  const [title, setTitle] = useState(existing?.title ?? '');
  const [body, setBody] = useState(existing?.body ?? '');
  const [category, setCategory] = useState<Category>(existing?.category ?? 'Announcement');
  const [eventId, setEventId] = useState<string | undefined>(existing?.eventId);
  const [pinned, setPinned] = useState(existing?.pinned ?? false);
  const [mode, setMode] = useState<'Now' | 'Later'>(existing?.status === 'scheduled' && !alreadyLive ? 'Later' : 'Now');
  const [when, setWhen] = useState<Date | null>(existing?.publishAt ? new Date(existing.publishAt) : null);
  const [pickEvent, setPickEvent] = useState(false);
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const savingRef = useRef(false);
  // Fixed when the form opens, so saving twice rewrites the same post instead of making a second one.
  const [newId] = useState(() => `a_${Date.now()}`);

  const snap = () => JSON.stringify([orgId, title, body, category, eventId, pinned, mode, when?.toISOString()]);
  const [initial] = useState(snap); // form contents when it opened
  const dirty = snap() !== initial;

  const myEvents = events.filter((e) => e.orgId === orgId && e.status === 'published');
  const linked = myEvents.find((e) => e.id === eventId);
  const currentPin = announcements.find((a) => a.orgId === orgId && a.pinned && a.status !== 'draft' && a.id !== existing?.id);
  const ready = !!orgId && title.trim() !== '' && body.trim() !== '' && (mode === 'Now' || !!when);

  const persist = async (asDraft: boolean) => {
    if (!orgId) return false;
    if (!asDraft && mode === 'Later' && (!when || when.getTime() <= Date.now())) {
      setErr('Pick a date and time in the future.');
      return false;
    }
    const status = asDraft ? 'draft' : mode === 'Later' ? 'scheduled' : 'published';
    const a: Announcement = {
      id: existing?.id ?? newId,
      orgId,
      title: title.trim(), body: body.trim(), category, eventId, pinned,
      status,
      // Editing a live post keeps its place in the feed (a scheduled one keeps its go-live time).
      createdAt: alreadyLive && status === 'published' ? (existing!.publishAt ?? existing!.createdAt) : new Date().toISOString(),
      publishAt: status === 'scheduled' ? when!.toISOString() : undefined,
    };
    return saveAnnouncement(a, asDraft ? 'Draft saved.' : status === 'scheduled' ? 'Post scheduled.' : 'Announcement posted.');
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
  const draftable = !!orgId && (title.trim() !== '' || body.trim() !== '');

  return (
    <Screen edges={['top', 'bottom']}>
      <TopBar title={existing ? 'Edit announcement' : 'New announcement'} icon="close" />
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
          <Input label="Title" value={title} onChangeText={setTitle} placeholder="What’s the announcement?" />
          <Input label="Details" multiline value={body} onChangeText={setBody} placeholder="Add the details students need" />

          <Label>Category</Label>
          <View style={{ flexDirection: 'row', marginBottom: 16 }}>
            {CATS.map((c) => <Pill key={c} label={c} active={c === category} onPress={() => setCategory(c)} />)}
          </View>

          <Label>Linked event</Label>
          <Pressable accessibilityRole="button" onPress={() => setPickEvent(true)} style={({ pressed }) => [{ ...FIELD, paddingHorizontal: 14, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 16 }, pressed && PRESSED]}>
            <Text style={{ fontSize: 16, color: linked ? C.text : C.muted }}>{linked ? `${linked.title} · ${fmtShort(linked.date)}` : 'Link an event (optional)'}</Text>
            <Ionicons name="link-outline" size={20} color={C.muted} />
          </Pressable>

          <SwitchRow
            label="Pin to top" value={pinned} onChange={setPinned}
            sub={pinned && currentPin ? `Replaces ${admin ? 'this group’s' : 'your current'} pinned post: “${currentPin.title}”` : undefined}
          />

          <View style={{ marginTop: 8 }}><Label>Publish</Label></View>
          {canSchedule ? <Segmented options={['Now', 'Later'] as const} value={mode} onChange={(m) => { setMode(m); setErr(''); }} /> : <Text style={{ color: C.muted }}>Now (already published)</Text>}
          {mode === 'Later' ? (
            <View style={{ marginTop: 12 }}>
              <DateTimeField label="Go live on" mode="datetime" value={when} onChange={(d) => { setWhen(d); setErr(''); }} error={err} />
            </View>
          ) : null}

          <View style={{ gap: 12, marginTop: 24 }}>
            <Button title={busy ? 'Saving…' : mode === 'Later' ? 'Schedule' : 'Post'} disabled={!ready || busy} onPress={() => finish(false)} />
            {!existing || existing.status === 'draft' ? <Button title="Save draft" variant="ghost" disabled={!draftable || busy} onPress={() => finish(true)} /> : null}
          </View>
        </ScrollView>
      </KeyboardAvoidingView>

      <MenuSheet
        visible={pickOrg} onClose={() => setPickOrg(false)} title="Post as"
        items={orgs.map((o) => ({ label: o.name, onPress: () => { setOrgId(o.id); setEventId(undefined); } }))}
      />
      <MenuSheet
        visible={pickEvent} onClose={() => setPickEvent(false)} title={admin ? 'Link one of this group’s events' : 'Link one of your events'}
        items={[
          { label: 'None', onPress: () => setEventId(undefined) },
          ...myEvents.map((e) => ({ label: `${e.title} · ${fmtShort(e.date)}`, onPress: () => setEventId(e.id) })),
        ]}
      />
    </Screen>
  );
}
