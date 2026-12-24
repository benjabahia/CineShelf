import { useSyncExternalStore } from 'react';

export interface Toast {
  id: number;
  text: string;
  action?: { label: string; run: () => void };
}

let current: Toast | null = null;
let timer: ReturnType<typeof setTimeout> | undefined;
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());

export function toast(text: string, action?: Toast['action']): void {
  clearTimeout(timer);
  current = { id: Date.now(), text, action };
  timer = setTimeout(hideToast, action ? 6000 : 3500);
  emit();
}

export function toastError(error: unknown): void {
  toast(error instanceof Error ? error.message : 'Algo deu errado. Tente de novo.');
}

export function hideToast(): void {
  clearTimeout(timer);
  current = null;
  emit();
}

const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => listeners.delete(l);
};

export const useToast = () => useSyncExternalStore(subscribe, () => current, () => current);
