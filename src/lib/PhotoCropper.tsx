import React, { useEffect, useMemo, useState } from 'react';
import { Animated, Modal, PanResponder, StyleSheet, View } from 'react-native';
import { Text } from './Text';
import { C, PAD, R, SP, TYPE } from './theme';
import { Button, Screen, TopBar } from './ui';
import { CropRect, Picked, RATIO } from './groupImages';
import { GroupImageKind } from './types';

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

/**
 * Full-screen step after picking a photo: the photo fills the frame (square for the picture, 3:1 for
 * the banner) and the officer drags it to choose what shows. Built in-app because the iPhone's own
 * crop box is always square. Calls onDone with the chosen area in the photo's own pixels.
 */
export function PhotoCropper({ kind, src, onCancel, onDone }: {
  kind: GroupImageKind; src: Picked | null; onCancel: () => void; onDone: (rect: CropRect) => void;
}) {
  const ratio = RATIO[kind];
  const [frameW, setFrameW] = useState(0);
  const frameH = frameW / ratio;
  // "Cover" fit: the photo fills the frame and overflows on one side; that side is what you drag.
  const scale = src && frameW ? Math.max(frameW / src.width, frameH / src.height) : 1;
  const shownW = src ? src.width * scale : 0;
  const shownH = src ? src.height * scale : 0;
  const minX = Math.min(0, frameW - shownW);
  const minY = Math.min(0, frameH - shownH);

  // Where the photo's top-left sits in the frame (≤ 0). While dragging, the drag is held as an
  // Animated offset; on release it is folded in and pulled back inside the photo's edges.
  const [pos] = useState(() => new Animated.ValueXY({ x: 0, y: 0 }));

  // Start centered on each new photo (and when the frame is first measured).
  useEffect(() => {
    pos.setOffset({ x: 0, y: 0 });
    pos.setValue({ x: minX / 2, y: minY / 2 });
  }, [src?.uri, minX, minY, pos]);

  const pan = useMemo(() => {
    const settle = () => {
      pos.flattenOffset();
      pos.stopAnimation(({ x, y }) => pos.setValue({ x: clamp(x, minX, 0), y: clamp(y, minY, 0) }));
    };
    return PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onMoveShouldSetPanResponder: () => true,
      onPanResponderTerminationRequest: () => false,
      onPanResponderGrant: () => pos.extractOffset(),
      onPanResponderMove: (_, g) => pos.setValue({ x: g.dx, y: g.dy }),
      onPanResponderRelease: settle,
      onPanResponderTerminate: settle,
    });
  }, [minX, minY, pos]);

  // Shown position, held at the photo's edges even mid-drag.
  const edge = (v: Animated.Value, min: number) =>
    min < 0 ? v.interpolate({ inputRange: [min, 0], outputRange: [min, 0], extrapolate: 'clamp' }) : 0;
  const translate = [{ translateX: edge(pos.x, minX) }, { translateY: edge(pos.y, minY) }];

  const done = () => {
    if (!src || !frameW) return;
    const width = Math.min(src.width, Math.round(frameW / scale));
    const height = Math.min(src.height, Math.round(frameH / scale));
    pos.flattenOffset();
    pos.stopAnimation(({ x, y }) => onDone({
      originX: clamp(Math.round(-clamp(x, minX, 0) / scale), 0, src.width - width),
      originY: clamp(Math.round(-clamp(y, minY, 0) / scale), 0, src.height - height),
      width, height,
    }));
  };

  const tall = shownH - frameH > shownW - frameW;
  const fits = minX > -1 && minY > -1; // already the right shape: nothing to drag
  const pfp = kind === 'pfp';
  return (
    <Modal visible={!!src} animationType="slide" onRequestClose={onCancel}>
      <Screen edges={['top', 'bottom']}>
        <TopBar title={pfp ? 'Position picture' : 'Position banner'} icon="close" onBack={onCancel} />
        <View style={{ padding: PAD, gap: SP.lg }}>
          <View
            {...pan.panHandlers}
            accessibilityLabel={`${pfp ? 'Picture' : 'Banner'} preview. The middle of the photo is used unless you drag it.`}
            onLayout={(e) => setFrameW(e.nativeEvent.layout.width)}
            style={[
              s.frame,
              // The picture's frame is a circle, like the picture everywhere else, so officers see what gets cut.
              pfp ? { width: SQUARE_W, alignSelf: 'center', borderRadius: SQUARE_W / 2 } : { width: '100%', borderRadius: R.lg },
              { height: frameH || undefined, aspectRatio: frameH ? undefined : ratio },
            ]}
          >
            {src && frameW ? (
              <Animated.Image
                source={{ uri: src.uri }}
                style={{ position: 'absolute', left: 0, top: 0, width: shownW, height: shownH, transform: translate }}
              />
            ) : null}
          </View>
          <Text style={s.hint}>
            {fits
              ? 'The whole photo fits.'
              : `Drag ${tall ? 'up or down' : 'left or right'} to choose the part that shows${pfp ? '.' : ' across the top of the group’s page.'}`}
          </Text>
          <Button title={pfp ? 'Use this picture' : 'Use this banner'} onPress={done} disabled={!src || !frameW} />
        </View>
      </Screen>
    </Modal>
  );
}

const SQUARE_W = 260;

const s = StyleSheet.create({
  frame: { overflow: 'hidden', backgroundColor: C.soft },
  hint: { color: C.muted, fontSize: TYPE.small, textAlign: 'center' },
});
