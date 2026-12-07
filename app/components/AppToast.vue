<template>
  <div ref="host" class="toast-host" popover="manual">
    <TransitionGroup
      name="toast"
      tag="div"
      class="toast-stack"
      role="status"
      aria-live="polite"
      @after-leave="onAfterLeave"
    >
      <div v-for="item in toasts" :key="item.id" class="toast-pill">
        <Icon v-if="item.icon" :icon="item.icon" :size="16" color="#efefef" aria-hidden="true" />
        <span class="toast-text">
          <strong v-if="item.strong">{{ item.strong }}</strong>{{ item.message }}
        </span>
      </div>
    </TransitionGroup>
  </div>
</template>

<script setup lang="ts">
import { promoteCursorLayer } from "~/utils/cursor";

const toasts = useToasts();
const toastRevision = useToastRevision();
const host = ref<HTMLElement | null>(null);

const promote = () => {
  const el = host.value;
  if (!el || !toasts.value.length || typeof el.showPopover !== "function") return;
  try {
    if (el.matches(":popover-open")) el.hidePopover();
    el.showPopover();
    promoteCursorLayer();
  } catch {
    // Ignore if disconnected or unsupported
  }
};

const onAfterLeave = () => {
  const el = host.value;
  if (!el || toasts.value.length || typeof el.hidePopover !== "function") return;
  try {
    if (el.matches(":popover-open")) el.hidePopover();
  } catch {
    // Ignore
  }
};

watch(toastRevision, promote, { flush: "post" });

onMounted(() => {
  if (toasts.value.length) promote();
});
</script>

<style scoped>
.toast-host {
  position: fixed;
  inset: 20px 0 auto;
  width: 100%;
  max-width: none;
  margin: 0;
  padding: 0;
  border: 0;
  background: transparent;
  color: inherit;
  overflow: visible;
  pointer-events: none;
  z-index: 2000;
}

.toast-stack {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 12px;
  pointer-events: none;
}

.toast-pill {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  padding: 10px 18px;
  border-radius: 25px;
  background: #00000040;
  color: #efefef;
  font-size: 14px;
  line-height: 1.4;
  white-space: nowrap;
  -webkit-backdrop-filter: blur(10px);
  backdrop-filter: blur(10px);
  box-shadow: 0 4px 16px rgb(0 0 0 / 16%);
}

.toast-enter-active,
.toast-leave-active {
  transition: opacity 0.25s ease, transform 0.25s var(--ease-out);
}

.toast-enter-from,
.toast-leave-to {
  opacity: 0;
  transform: translateY(-16px);
}
</style>
