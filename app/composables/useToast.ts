import { ref, shallowRef } from "vue";
import type { IconDef } from "~/utils/icons";

export interface ToastOptions {
  message: string;
  strong?: string;
  icon?: IconDef;
  duration?: number;
  grouping?: boolean;
}

export interface ToastItem extends ToastOptions {
  id: number;
}

const toasts = shallowRef<ToastItem[]>([]);
const toastRevision = ref(0);
const timers = new Map<number, ReturnType<typeof setTimeout>>();
let seq = 0;

function dismiss(id: number) {
  const t = timers.get(id);
  if (t) {
    clearTimeout(t);
    timers.delete(id);
  }
  toasts.value = toasts.value.filter((item) => item.id !== id);
}

export function showToast(input: string | ToastOptions) {
  if (!import.meta.client) return;
  const opts: ToastOptions = typeof input === "string" ? { message: input } : input;
  const duration = opts.duration ?? 3000;

  if (opts.grouping) {
    const existing = toasts.value.find(
      (item) => item.message === opts.message && item.strong === opts.strong,
    );
    if (existing) {
      const prev = timers.get(existing.id);
      if (prev) clearTimeout(prev);
      if (duration > 0) timers.set(existing.id, setTimeout(() => dismiss(existing.id), duration));
      toastRevision.value += 1;
      return;
    }
  }

  const id = ++seq;
  toasts.value = [...toasts.value, { id, ...opts }];
  toastRevision.value += 1;
  if (duration > 0) timers.set(id, setTimeout(() => dismiss(id), duration));
}

export function useToasts() {
  return toasts;
}

export function useToastRevision() {
  return toastRevision;
}

export function promoteToastLayer() {
  if (toasts.value.length) toastRevision.value += 1;
}
