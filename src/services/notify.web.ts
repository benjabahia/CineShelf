export const prepareNotifications = async (): Promise<void> => undefined;
export const notify = async (_body: string, _linkId: string): Promise<boolean> => false;
export const onNotificationOpen = (_open: (linkId: string) => void) => (): void => undefined;
