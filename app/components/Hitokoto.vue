<template>
  <div
    v-show="!store.musicOpenState"
    class="hitokoto"
    :inert="store.musicOpenState"
    :class="{ 'mobile-music': mobileMusic }"
    @mouseenter="onCardEnter"
    @mouseleave="openMusicShow = false"
    @click.stop
  >
    <!-- 打开音乐面板 -->
    <Transition name="fade">
      <button
        v-if="playerConfigured"
        type="button"
        class="open-music"
        :class="{ 'open-music-visible': mobileMusic || openMusicShow }"
        aria-controls="music-controls"
        @focusin="warmMusic"
        @click="openMusicPanel"
      >
        <Icon :icon="IconMusicMenu" :size="18" color="#efefef" aria-hidden="true" />
        <span>打开音乐播放器</span>
      </button>
    </Transition>
    <!-- 一言内容 -->
    <Transition name="fade" mode="out-in">
      <div :key="hitokotoData.text" class="content" @click="updateHitokoto">
        <span class="text">{{ hitokotoData.text }}</span>
        <span v-if="hitokotoData.from" class="from">-「&nbsp;{{ hitokotoData.from }}&nbsp;」</span>
      </div>
    </Transition>
  </div>
</template>

<script setup lang="ts">
import { debounce, getHitokoto, warmUpMusic } from "~/utils/api";
import { IconError, IconMusicMenu } from "~/utils/icons";

const props = defineProps<{ playerConfigured: boolean }>();
const store = useMainStore();
const config = useRuntimeConfig().public;
const mobileMusic = computed(() => props.playerConfigured && store.mobileFuncState);
const warmMusic = () => {
  if (props.playerConfigured) warmUpMusic(config);
};
const onCardEnter = () => {
  openMusicShow.value = true;
  warmMusic();
};
const openMusicPanel = () => {
  store.musicLoaded = true;
  store.musicOpenState = true;
};

// 开启音乐面板按钮显隐
const openMusicShow = ref(false);

// 一言数据
const CACHE_KEY = "hitokoto";
const hitokotoData = reactive({
  text: "每一个不曾起舞的日子，都是对生活的辜负！",
  from: "尼采",
});

// 获取一言数据
const getHitokotoData = async (manual = false) => {
  try {
    const result = await getHitokoto();
    hitokotoData.text = result.hitokoto;
    hitokotoData.from = result.from || result.from_who || "";
    try {
      localStorage.setItem(CACHE_KEY, JSON.stringify({ text: hitokotoData.text, from: hitokotoData.from }));
    } catch {
      // 存储不可用时只是下次没有缓存
    }
  } catch (error) {
    console.error("一言获取失败：", error);
    // 接口偶尔很慢：自动加载失败时保留当前内容，只有用户主动刷新才提示
    if (manual) {
      showToast({
        message: "一言获取失败",
        icon: IconError,
      });
    }
  }
};

// 更新一言数据（防抖）
const updateHitokoto = debounce(() => getHitokotoData(true), 500);

onMounted(() => {
  try {
    const cached = JSON.parse(localStorage.getItem(CACHE_KEY) ?? "null");
    if (cached?.text) Object.assign(hitokotoData, cached);
  } catch {
    // 缓存不可用时显示默认内容
  }
  getHitokotoData();
});

onBeforeUnmount(() => updateHitokoto.cancel());
</script>

<style lang="scss" scoped>
.hitokoto {
  position: relative;
  width: 100%;
  height: 100%;
  padding: 20px;
  &.mobile-music {
    padding-top: 38px;
    .open-music {
      min-height: 34px;
    }
  }
  @media (hover: none) {
    padding-top: 38px;
    .open-music {
      min-height: 34px;
      opacity: 1;
      pointer-events: auto;
    }
  }
  .open-music {
    width: 100%;
    position: absolute;
    top: 0;
    left: 0;
    display: flex;
    align-items: center;
    justify-content: center;
    background: #00000026;
    border: 0;
    font: inherit;
    padding: 4px 0;
    border-radius: 8px 8px 0 0;
    opacity: 0;
    pointer-events: none;
    transition: opacity 0.2s;
    &.open-music-visible,
    &:focus-visible {
      opacity: 1;
      pointer-events: auto;
    }
    &:focus-visible {
      outline: 2px solid currentColor;
      outline-offset: -2px;
    }
    .i-icon {
      width: 18px;
      height: 18px;
      display: block;
      margin-right: 8px;
    }
    span {
      font-size: 0.95rem;
    }
  }
  .content {
    height: 100%;
    display: flex;
    flex-direction: column;
    justify-content: space-evenly;
    .text {
      font-size: 1.1rem;
      line-height: 1.5;
      overflow-wrap: break-word;
      text-overflow: ellipsis;
      overflow: hidden;
      display: -webkit-box;
      -webkit-line-clamp: 3;
      -webkit-box-orient: vertical;
    }
    .from {
      margin-top: 8px;
      align-self: flex-end;
      max-width: 100%;
      font-size: 1rem;
      font-weight: 400;
      overflow: hidden;
      white-space: nowrap;
      text-overflow: ellipsis;
    }
  }
}
</style>
