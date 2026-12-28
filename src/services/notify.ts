import * as Notifications from 'expo-notifications';
import { AppState, Platform } from 'react-native';

const CHANNEL = 'reels';

/** Pede a permissão uma única vez, quando chega a primeira partilha. */
export async function prepareNotifications(): Promise<void> {
  if (Platform.OS === 'android') {
    await Notifications.setNotificationChannelAsync(CHANNEL, { name: 'Reels', importance: Notifications.AndroidImportance.DEFAULT });
  }
  const { granted, canAskAgain } = await Notifications.getPermissionsAsync();
  if (!granted && canAskAgain) await Notifications.requestPermissionsAsync();
}

/** Aviso local, sem servidor. Com o app na tela, quem avisa é a própria interface. */
export async function notify(body: string, linkId: string): Promise<boolean> {
  if (AppState.currentState === 'active') return false;
  const { granted } = await Notifications.getPermissionsAsync();
  if (!granted) return false;
  await Notifications.scheduleNotificationAsync({
    // O mesmo id substitui um aviso anterior sobre o mesmo Reel.
    identifier: linkId,
    content: { title: 'CineShelf', body, data: { linkId } },
    trigger: Platform.OS === 'android' ? { channelId: CHANNEL } : null,
  });
  return true;
}

/** Toque em um aviso, inclusive o que abriu o app. */
export function onNotificationOpen(open: (linkId: string) => void): () => void {
  const handle = (response: Notifications.NotificationResponse | null) => {
    const linkId = response?.notification.request.content.data?.linkId;
    if (typeof linkId !== 'string') return;
    Notifications.clearLastNotificationResponse();
    open(linkId);
  };
  handle(Notifications.getLastNotificationResponse());
  const subscription = Notifications.addNotificationResponseReceivedListener(handle);
  return () => subscription.remove();
}
