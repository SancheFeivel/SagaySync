import React, { useState } from 'react';
import { Alert, Platform, ScrollView, StyleSheet, View } from 'react-native';
import { Text } from '../lib/Text';
import { useLocalSearchParams } from 'expo-router';
import { C, PAD, SERIF, SP, TYPE } from '../lib/theme';
import { useStore } from '../lib/store';
import { Button, Card, Empty, Screen, TopBar } from '../lib/ui';
import { GroupHeader } from '../lib/GroupHeader';
import { PhotoCropper } from '../lib/PhotoCropper';
import { CropRect, Picked, pickPhoto, shrink } from '../lib/groupImages';
import { GroupImageKind } from '../lib/types';

const TEXT = {
  pfp: {
    title: 'Profile picture',
    sub: 'Shows as a circle, like on Facebook, so your page’s profile picture works. It shows next to every post from the group. You’ll choose which part shows.',
    removeQ: 'Remove the picture?',
  },
  banner: {
    title: 'Banner',
    sub: 'A wide photo across the top of the group’s page. You’ll choose which part shows.',
    removeQ: 'Remove the banner?',
  },
} as const;

/**
 * Change a group's picture and banner (`?id=`). Open to that group's officers and to school admins.
 * The preview at the top is the same header students see on the group's page.
 */
export default function GroupLook() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { orgs, admin, officer, setGroupImage } = useStore();
  const [busy, setBusy] = useState<GroupImageKind | null>(null);
  // A picked photo waiting to be positioned in the cropper.
  const [toPosition, setToPosition] = useState<{ kind: GroupImageKind; photo: Picked } | null>(null);
  const org = orgs.find((o) => o.id === id);

  const shell = (body: React.ReactNode) => (
    <Screen edges={['top', 'bottom']}><TopBar title="Picture and banner" icon="close" />{body}</Screen>
  );
  if (!org) return shell(<Empty text="This group is no longer available." />);
  if (!admin && officer?.orgId !== org.id) {
    return shell(<Empty icon="lock-closed-outline" text="Only this group’s officers and school admins can change this." />);
  }
  if (Platform.OS === 'web') return shell(<Empty icon="phone-portrait-outline" text="Open SagaySync on your phone to change these." />);

  const failed = () => Alert.alert('Couldn’t use that photo', 'Try a different photo.');

  const choose = async (kind: GroupImageKind) => {
    try {
      const photo = await pickPhoto(kind);
      if (photo) setToPosition({ kind, photo }); // null = closed the library
    } catch {
      failed();
    }
  };

  const applyCrop = async (rect: CropRect) => {
    const p = toPosition;
    setToPosition(null);
    if (!p) return;
    setBusy(p.kind);
    try {
      await setGroupImage(org.id, p.kind, await shrink(p.kind, p.photo.uri, rect));
    } catch {
      failed();
    } finally {
      setBusy(null);
    }
  };

  const remove = (kind: GroupImageKind) =>
    Alert.alert(
      TEXT[kind].removeQ,
      kind === 'pfp' ? `${org.name} will show its letters instead.` : 'The top of the group’s page goes back to plain.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Remove', style: 'destructive',
          onPress: async () => {
            setBusy(kind);
            await setGroupImage(org.id, kind, null);
            setBusy(null);
          },
        },
      ],
    );

  const row = (kind: GroupImageKind) => {
    const has = kind === 'pfp' ? !!org.pfpV : !!org.bannerV;
    return (
      <Card style={{ marginBottom: SP.md, gap: SP.md }}>
        <View style={{ gap: SP.xs }}>
          <Text style={s.title}>{TEXT[kind].title}</Text>
          <Text style={s.sub}>{TEXT[kind].sub}</Text>
        </View>
        <View style={{ flexDirection: 'row', gap: SP.sm }}>
          <Button
            title={busy === kind ? 'Saving…' : has ? 'Change' : 'Choose photo'} icon="image-outline"
            variant={has ? 'ghost' : 'primary'} disabled={!!busy} onPress={() => choose(kind)} style={{ flex: 1 }}
          />
          {has ? <Button title="Remove" variant="ghost" disabled={!!busy} onPress={() => remove(kind)} /> : null}
        </View>
      </Card>
    );
  };

  return (
    <Screen edges={['top', 'bottom']}>
      <TopBar title="Picture and banner" icon="close" />
      <ScrollView contentContainerStyle={{ padding: PAD, paddingTop: SP.sm, paddingBottom: 32 }}>
        <Text style={s.hint}>This is how {org.name}’s page looks to students.</Text>
        <GroupHeader org={org} back={false} />
        {row('pfp')}
        {row('banner')}
      </ScrollView>
      <PhotoCropper
        kind={toPosition?.kind ?? 'pfp'} src={toPosition?.photo ?? null}
        onCancel={() => setToPosition(null)} onDone={applyCrop}
      />
    </Screen>
  );
}

const s = StyleSheet.create({
  hint: { color: C.muted, marginBottom: SP.md },
  title: { fontSize: TYPE.title, fontWeight: '700', color: C.text, fontFamily: SERIF },
  sub: { color: C.muted, fontSize: TYPE.small },
});
