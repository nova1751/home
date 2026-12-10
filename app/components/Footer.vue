<template>
  <footer id="footer" :class="{ blur: footerBlurActive }">
    <Transition name="fade">
      <div v-if="!store.playerState || !store.playerLrcShow" class="power">
        <span>
          Copyright&nbsp;&copy;
          <span v-if="siteStartDate?.length >= 4" class="site-start">
            {{ siteStartDate.substring(0, 4) }}
            -
          </span>
          {{ fullYear }}
          <a :href="siteUrl">{{ siteAnthor }}</a>
        </span>
        <!-- 以下信息请不要修改哦 -->
        <span class="hidden">
          &amp;&nbsp;Made&nbsp;by
          <a :href="config.github" target="_blank" rel="noopener">
            {{ config.author }}
          </a>
        </span>
        <!-- 站点备案 -->
        <a v-if="siteIcp" href="https://beian.miit.gov.cn" target="_blank" rel="noopener">
          &amp;
          {{ siteIcp }}
        </a>
      </div>
      <div v-else class="lrc">
        <button
          type="button"
          class="lrc-all"
          aria-label="打开音乐列表"
          title="打开音乐列表"
          @click="openPlaylist"
        >
          <Icon :icon="IconMusicOne" :size="18" color="#efefef" aria-hidden="true" />
          <span :key="store.getPlayerLrc" class="lrc-text text-hidden">{{ store.getPlayerLrc }}</span>
          <Icon :icon="IconMusicOne" :size="18" color="#efefef" aria-hidden="true" />
        </button>
      </div>
    </Transition>
  </footer>
</template>

<script setup lang="ts">
import { IconMusicOne } from "~/utils/icons";

const store = useMainStore();
const { config, siteLink } = useSite();
const fullYear = ref(new Date().getFullYear());

// 加载配置数据
const siteStartDate = config.siteStart;
const siteIcp = config.siteIcp;
const siteAnthor = config.siteAuthor;
const siteUrl = siteLink;

// 默认开启毛玻璃预渲染，挂载后再同步用户本地偏好与客户端年份，既零闪烁又无跨年 hydration 警告
const mounted = ref(false);
const footerBlurActive = computed(() => (mounted.value ? store.footerBlur : true));
const openPlaylist = () => {
  store.musicLoaded = true;
  store.musicListShow = true;
};
onMounted(() => {
  mounted.value = true;
  fullYear.value = new Date().getFullYear();
});
</script>

<style lang="scss" scoped>
#footer {
  width: 100%;
  position: absolute;
  bottom: 0;
  left: 0;
  height: 46px;
  line-height: 46px;
  text-align: center;
  z-index: 0;
  font-size: 14px;
  .power {
    animation: fade 0.7s ease-out 0.3s backwards;
  }
  .lrc {
    padding: 0 20px;
    display: flex;
    flex-direction: row;
    align-items: center;
    justify-content: center;
    .lrc-all {
      max-width: 98%;
      padding: 0 10px;
      border: 0;
      border-radius: 6px;
      background: transparent;
      color: inherit;
      font: inherit;
      line-height: inherit;
      cursor: pointer;
      display: flex;
      flex-direction: row;
      justify-content: center;
      align-items: center;
      transition: opacity 0.2s var(--ease-out);
      &:hover { opacity: 0.85; }
      &:focus-visible { outline: 2px solid currentColor; outline-offset: -4px; }
      .lrc-text {
        margin: 0 8px;
        animation: lyric-in 0.15s ease-out;
      }
      .i-icon {
        flex: none;
        width: 18px;
        height: 18px;
        display: inherit;
      }
    }
  }
  &.blur {
    backdrop-filter: blur(10px);
    background: rgb(0 0 0 / 25%);
    font-size: 16px;
  }
  .fade-enter-active,
  .fade-leave-active {
    transition: opacity 0.15s ease-in-out;
  }
  .fade-leave-active {
    position: absolute;
    inset: 0;
    pointer-events: none;
  }
  @media (max-width: 720px) {
    font-size: 0.85rem;
    &.blur {
      font-size: 0.85rem;
    }
  }
  @media (max-width: 480px) {
    .hidden {
      display: none;
    }
  }
}
@keyframes lyric-in {
  from { opacity: 0.75; }
  to { opacity: 1; }
}
</style>
