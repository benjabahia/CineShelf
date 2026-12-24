import * as Haptics from 'expo-haptics';
import { Platform } from 'react-native';

const on = Platform.OS !== 'web';
export const tap = () => void (on && Haptics.selectionAsync());
export const success = () => void (on && Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success));
