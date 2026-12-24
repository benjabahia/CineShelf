import Ionicons from '@expo/vector-icons/Ionicons';
import { BlurView } from 'expo-blur';
import { Tabs } from 'expo-router/js-tabs';
import { Platform, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import type { IconName } from '@/ui/controls';
import { tap } from '@/ui/haptics';
import { color, TAB_BAR } from '@/ui/theme';

const icon = (on: IconName, off: IconName) =>
  function TabIcon({ focused, color: tint }: { focused: boolean; color: unknown }) {
    return <Ionicons name={focused ? on : off} size={23} color={tint as string} />;
  };

export default function TabsLayout() {
  const { bottom } = useSafeAreaInsets();
  return (
    <Tabs
      screenListeners={{ tabPress: tap }}
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: color.light,
        tabBarInactiveTintColor: color.faint,
        tabBarLabelStyle: { fontSize: 11, fontWeight: '600' },
        tabBarStyle: {
          position: 'absolute',
          height: TAB_BAR + bottom,
          paddingTop: 6,
          borderTopWidth: StyleSheet.hairlineWidth,
          borderTopColor: color.line,
          backgroundColor: 'transparent',
          elevation: 0,
        },
        tabBarBackground: () =>
          Platform.OS === 'ios' ? (
            <BlurView tint="systemChromeMaterialDark" intensity={90} style={StyleSheet.absoluteFill} />
          ) : (
            <View style={[StyleSheet.absoluteFill, { backgroundColor: 'rgba(11,11,13,0.97)' }]} />
          ),
      }}
    >
      <Tabs.Screen name="index" options={{ title: 'Início', tabBarIcon: icon('home', 'home-outline') }} />
      <Tabs.Screen name="collection" options={{ title: 'Coleção', tabBarIcon: icon('grid', 'grid-outline') }} />
      <Tabs.Screen name="for-you" options={{ title: 'Para você', tabBarIcon: icon('sparkles', 'sparkles-outline') }} />
      <Tabs.Screen name="together" options={{ title: 'Juntos', tabBarIcon: icon('people', 'people-outline') }} />
    </Tabs>
  );
}
