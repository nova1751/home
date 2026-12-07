<template>
  <div class="box">
    <button type="button" class="close" aria-label="关闭功能面板" @click="$emit('close')">
      <Icon :icon="IconCloseOne" :size="26" color="#ffffffb0" aria-hidden="true" />
    </button>
    <button
      type="button"
      class="setting"
      aria-label="打开设置"
      aria-haspopup="dialog"
      @click="store.setOpenState = true"
    >
      <Icon :icon="IconSettingTwo" :size="26" color="#ffffffb0" aria-hidden="true" />
    </button>
    <div class="content">
      <div class="time-capsule">
        <div class="title">
          <Icon :icon="IconHourglassFull" :size="24" aria-hidden="true" />
          <span>时光胶囊</span>
        </div>
        <div v-for="{ key, period, unit } in periods" :key="key" class="period">
          <div class="summary">
            <span :id="`capsule-${key}`">{{ period }}已经度过了 {{ timeData[key].elapsed }} {{ unit }}</span>
            <span aria-hidden="true">{{ timeData[key].pass }}%</span>
          </div>
          <div
            class="progress-track"
            role="progressbar"
            :aria-labelledby="`capsule-${key}`"
            :aria-valuenow="timeData[key].pass"
            aria-valuemin="0"
            aria-valuemax="100"
          >
            <div class="progress-fill" :style="{ width: `${timeData[key].pass}%` }" />
          </div>
        </div>
        <div v-if="startDate.length >= 4 && store.siteStartShow">
          <span class="text">{{ startDateText }}</span>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { IconCloseOne, IconHourglassFull, IconSettingTwo } from "~/utils/icons-lazy";
import { getTimeCapsule, siteDateStatistics } from "~/utils/getTime";

defineEmits<{ close: [] }>();
const store = useMainStore();

const periods = [
  { key: "day", period: "今日", unit: "小时" },
  { key: "week", period: "本周", unit: "天" },
  { key: "month", period: "本月", unit: "天" },
  { key: "year", period: "今年", unit: "个月" },
] as const;

const timeData = ref(getTimeCapsule());
const startDate = useRuntimeConfig().public.siteStart;
const startDateText = ref<string | null>(null);
let timeInterval: ReturnType<typeof setInterval> | undefined;

const update = () => {
  timeData.value = getTimeCapsule();
  if (startDate) startDateText.value = siteDateStatistics(new Date(startDate));
};

onMounted(() => {
  update();
  timeInterval = setInterval(update, 60 * 1000);
});

onBeforeUnmount(() => clearInterval(timeInterval));
</script>

<style lang="scss" scoped>
.box {
  position: relative;
  animation: fade var(--panel-enter) var(--panel-curve) backwards;
  border-radius: 6px;
  background-color: #00000040;
  backdrop-filter: blur(10px);

  .close,
  .setting {
    position: absolute;
    top: 14px;
    right: 14px;
    width: 36px;
    height: 36px;
    display: grid;
    place-items: center;
    background: transparent;
    border: 0;
    cursor: pointer;
    .i-icon {
      display: grid;
      transition: transform 0.3s;
    }

    @media (hover: hover) {
      &:hover .i-icon { transform: scale(1.2); }
    }

    &:is(:active, [data-pressed]) .i-icon {
      transform: scale(0.92);
      transition-duration: 0.08s;
    }
  }

  .setting {
    right: 54px;
    appearance: none;
    box-shadow: none;
    &:focus-visible {
      outline: none;
      :deep(svg) {
        stroke: white;
        filter: drop-shadow(0 0 2px white);
      }
      @media (forced-colors: active) { outline: 2px solid Highlight; }
    }
  }

  .content {
    animation: rise var(--panel-enter) var(--panel-curve) backwards;
    display: flex;
    flex-direction: column;
    padding: 58px 30px 30px;
    width: 100%;
    height: 100%;
  }

  .time-capsule {
    width: 100%;
    font-variant-numeric: tabular-nums;
    .title {
      display: flex;
      align-items: center;
      margin: 0.2rem 0 1.5rem;
      font-size: 1.1rem;
      .i-icon { margin-right: 6px; }
    }
    .summary {
      display: flex;
      justify-content: space-between;
      align-items: baseline;
      gap: 0.75rem;
      margin: 1.25rem 0 0.5rem;
      font-size: 0.95rem;
    }
    .progress-track {
      width: 100%;
      height: 8px;
      border-radius: 6px;
      overflow: hidden;
      background-color: #00000020;
    }
    .progress-fill {
      height: 100%;
      border-radius: 6px;
      background-color: #efefef;
      animation: fill-progress 0.9s var(--panel-curve) 0.16s backwards;
    }
    .text {
      display: block;
      margin: 1rem 0 0.5rem;
      font-size: 0.95rem;
    }
  }
}

@keyframes fill-progress {
  from { clip-path: inset(0 100% 0 0 round 6px); }
  to { clip-path: inset(0 0 0 0 round 6px); }
}
</style>
