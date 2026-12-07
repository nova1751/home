<template>
  <div ref="weatherCard" class="weather">
    <template v-if="weather">
      <span class="weather-city">{{ weather.city }}</span>
      <span class="weather-detail" :title="weatherDetail">
        <span>{{ weather.text }}&nbsp;{{ weather.temp }}℃</span>
        <span v-if="wind" class="weather-wind sm-hidden">{{ wind }}</span>
      </span>
    </template>
    <span v-else>{{ loading ? "天气加载中" : "天气暂不可用" }}</span>
  </div>
</template>

<script setup lang="ts">
import type { CurrentWeather } from "~/utils/weather";

const weatherCard = ref<HTMLDivElement | null>(null);
const loading = ref(true);
const weather = ref<(CurrentWeather & { city: string }) | null>(null);
const wind = computed(() => {
  if (!weather.value) return "";
  const { windDir, windScale } = weather.value;
  const direction = windDir && !windDir.endsWith("风") ? windDir + "风" : windDir;
  return [direction, windScale && windScale + " 级"].filter(Boolean).join(" ");
});
const weatherDetail = computed(() => {
  if (!weather.value) return "";
  return [`${weather.value.text} ${weather.value.temp}℃`, wind.value].filter(Boolean).join(" ");
});
let observer: IntersectionObserver | undefined;

async function loadWeather() {
  try {
    const { getLocalWeather } = await import("~/utils/weather");
    const { city, now } = await getLocalWeather();
    weather.value = { city, ...now };
  } catch {
    // 天气卡片内显示请求结果。
  } finally {
    loading.value = false;
  }
}

onMounted(() => {
  if (!weatherCard.value || !("IntersectionObserver" in window)) {
    void loadWeather();
    return;
  }
  observer = new IntersectionObserver(
    (entries) => {
      if (!entries.some((entry) => entry.isIntersecting)) return;
      observer?.disconnect();
      void loadWeather();
    },
    { rootMargin: "300px 0px" },
  );
  observer.observe(weatherCard.value);
});

onBeforeUnmount(() => observer?.disconnect());
</script>

<style scoped>
.weather {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 0.35em;
  width: 100%;
  white-space: nowrap;
  overflow: hidden;
}

.weather-city {
  flex: 0 0 auto;
}

.weather-detail {
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
}

.weather-wind {
  margin-inline-start: 0.35em;
}
</style>
