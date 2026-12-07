<template>
  <!-- 功能区域 -->
  <div id="home-widgets" :class="store.mobileFuncState ? 'function mobile' : 'function'">
    <div class="widgets-grid">
      <div class="left cards">
        <Hitokoto :player-configured="playerHasId" />
        <ClientOnly>
          <LazyMusic v-if="musicMounted" />
        </ClientOnly>
      </div>
      <div class="right cards">
        <div class="time">
          <div class="date">
            <span>{{ currentTime.year ?? "----" }}&nbsp;年&nbsp;</span>
            <span>{{ currentTime.month }}&nbsp;月&nbsp;</span>
            <span>{{ currentTime.day }}&nbsp;日&nbsp;</span>
            <span class="sm-hidden">{{ currentTime.weekday }}</span>
          </div>
          <div class="text">
            <span> {{ currentTime.hour }}:{{ currentTime.minute }}:{{ currentTime.second }}</span>
          </div>
        </div>
        <Weather />
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { getCurrentTime } from "~/utils/getTime";

const store = useMainStore();

// 当前时间（预渲染时为占位，挂载后开始走时）
const currentTime = ref<Partial<ReturnType<typeof getCurrentTime>>>({
  year: undefined,
  month: "--",
  day: "--",
  hour: "--",
  minute: "--",
  second: "--",
  weekday: "",
});
let timeInterval: ReturnType<typeof setInterval> | undefined;

const playerHasId = !!useRuntimeConfig().public.songId;

// 真正按需挂载音乐组件：开启自动播放或用户点击入口 / 按空格时才加载 Music 与 APlayer 分包
const musicMounted = ref(false);
watch(
  () => store.musicLoaded || store.musicOpenState || store.musicListShow || store.playerAutoplay,
  (needed) => {
    if (needed && playerHasId) musicMounted.value = true;
  },
  { immediate: true },
);

const onSpaceBeforeMount = (e: KeyboardEvent) => {
  if (!playerHasId || musicMounted.value || shouldIgnorePlayShortcut(e, store)) return;
  e.preventDefault();
  store.pendingPlayToggle = true;
  store.musicLoaded = true;
  musicMounted.value = true;
};

const updateTimeData = () => {
  currentTime.value = getCurrentTime();
};

onMounted(() => {
  if (playerHasId && store.playerAutoplay) musicMounted.value = true;
  window.addEventListener("keydown", onSpaceBeforeMount);
  updateTimeData();
  timeInterval = setInterval(updateTimeData, 1000);
});

onBeforeUnmount(() => {
  window.removeEventListener("keydown", onSpaceBeforeMount);
  clearInterval(timeInterval);
});
</script>

<style lang="scss" scoped>
.function {
  height: 165px;
  display: flex;
  align-items: center;

  .widgets-grid {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 20px;
    width: 100%;
    height: 100%;

    @media (max-width: 910px) {
      grid-template-columns: minmax(0, 1fr);
      .left {
        display: none;
      }
    }
  }

  &.mobile .widgets-grid {
    grid-template-columns: minmax(0, 1fr);
    .left {
      display: grid;
    }
    .right {
      display: none;
    }
  }

  .left,
  .right {
    width: 100%;
    height: 100%;
    min-width: 0;
  }

  .left {
    display: grid;
    grid-template: minmax(0, 1fr) / minmax(0, 1fr);
    > :deep(.hitokoto),
    > :deep(.music) {
      grid-area: 1 / 1;
      animation: fade 0.5s ease;
    }
  }

  .right {
    padding: 20px;
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: space-between;
    animation: rise 0.7s var(--ease-out) 0.18s backwards;
    .time {
      font-size: 1.1rem;
      text-align: center;
      .date {
        font-variant-numeric: tabular-nums;
        text-overflow: ellipsis;
        overflow: hidden;
        white-space: nowrap;
      }
      .text {
        margin-top: 10px;
        font-size: 3.25rem;
        letter-spacing: 2px;
        font-family: "UnidreamLED Clock", monospace;
      }
    }
  }
}
</style>
