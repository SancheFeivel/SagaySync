import React from 'react';
import { ColorValue } from 'react-native';
import { Tabs } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { C, FONT, ICON } from '../../lib/theme';
import { useStore } from '../../lib/store';
import { PlusButton } from '../../lib/PlusButton';

type Icon = keyof typeof Ionicons.glyphMap;
// Every tab uses the same outline set at the same size, active or not, so the icons share one stroke
// weight and look the same size. The active tab is shown by color (navy vs gray) and its label.
const icon = (name: Icon) => {
  // Tabs passes a ColorValue (which may be null); Ionicons only takes a string here.
  const TabIcon = ({ color }: { color: ColorValue }) =>
    <Ionicons name={name} size={ICON.lg} color={typeof color === 'string' ? color : undefined} />;
  return TabIcon;
};

export default function TabsLayout() {
  const { officer, admin } = useStore();
  const staff = !!officer || !!admin;
  const insets = useSafeAreaInsets();
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: C.navy,
        tabBarInactiveTintColor: C.muted,
        tabBarStyle: { height: 62 + insets.bottom, paddingTop: 6, backgroundColor: '#fff', borderTopColor: C.border },
        tabBarLabelStyle: { fontFamily: FONT.sans600, fontSize: 11 },
      }}
    >
      <Tabs.Screen name="index" options={{ title: 'Home', tabBarIcon: icon('home-outline') }} />
      <Tabs.Screen name="calendar" options={{ title: 'Calendar', tabBarIcon: icon('calendar-clear-outline') }} />
      {/* Officers and admins get an extra "+" in the middle. Hidden for students. */}
      <Tabs.Screen
        name="new"
        options={
          staff
            ? { title: 'New', tabBarButton: () => <PlusButton /> }
            : { title: 'New', href: null }
        }
      />
      <Tabs.Screen name="organizations" options={{ title: 'Groups', tabBarIcon: icon('people-outline') }} />
      <Tabs.Screen name="more" options={{ title: 'More', tabBarIcon: icon('grid-outline') }} />
    </Tabs>
  );
}