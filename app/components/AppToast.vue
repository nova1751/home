<template>
  <TransitionGroup name="toast" tag="div" class="toast-stack" role="status" aria-live="polite">
    <div v-for="item in toasts" :key="item.id" class="toast-pill">
      <Icon v-if="item.icon" :icon="item.icon" :size="16" color="#efefef" aria-hidden="true" />
      <span class="toast-text">
        <strong v-if="item.strong">{{ item.strong }}</strong>{{ item.message }}
      </span>
    </div>
  </TransitionGroup>
</template>

<script setup lang="ts">
const toasts = useToasts();
</script>

<style scoped>
.toast-stack {
  position: fixed;
  top: 20px;
  left: 50%;
  transform: translateX(-50%);
  z-index: 2000;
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
