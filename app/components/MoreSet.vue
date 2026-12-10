<template>
  <div class="set">
    <button
      type="button"
      class="close"
      aria-label="关闭设置"
      autofocus
      @click="store.setOpenState = false"
    >
      <Icon :icon="IconCloseOne" :size="26" color="#ffffffb0" aria-hidden="true" />
    </button>
    <div class="set-grid">
      <div class="left">
        <div class="logo text-hidden">
          <span class="bg">{{ domainName }}</span>
          <span class="sm">.{{ domainSuffix }}</span>
        </div>
        <div class="version">
          <div class="num">v&nbsp;{{ config.version }}</div>
          <a
            :href="config.github"
            target="_blank"
            rel="noopener"
            class="github"
            aria-label="Github 源代码仓库"
            data-tooltip="Github 源代码仓库"
          >
            <Icon :icon="IconGithubOne" :size="24" aria-hidden="true" />
          </a>
        </div>
        <section class="update">
          <header class="card-header">关于本站</header>
          <div class="upnote">
            <div v-for="item in aboutItems" :key="item" class="uptext">
              <Icon :icon="IconCheckSmall" :size="18" aria-hidden="true" />
              <span>{{ item }}</span>
            </div>
          </div>
        </section>
      </div>
      <div class="right">
        <div class="title">
          <Icon :icon="IconSettingTwo" :size="28" color="#ffffff60" aria-hidden="true" />
          <h2 id="settings-title" class="name">全局设置</h2>
        </div>
        <Settings />
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { IconCheckSmall, IconCloseOne, IconGithubOne, IconSettingTwo } from "~/utils/icons-lazy";

const store = useMainStore();
const { config, domainName, domainSuffix } = useSite();

const aboutItems = [
  "基于 Nuxt 4 静态预渲染，轻量化原生交互组件",
  "支持本地壁纸、必应每日一图与随机图源自由切换",
  "内建按需加载音乐播放器，支持空格键快捷控播",
  "中键点击空白处可进入纯壁纸欣赏，按 Esc 退出",
];
</script>

<style lang="scss" scoped>
.set {
  position: relative;
  padding: 40px;

  .close {
    position: absolute;
    top: 12px;
    right: 12px;
    width: 36px;
    height: 36px;
    display: grid;
    place-items: center;
    border: 0;
    border-radius: 6px;
    background: transparent;
    cursor: pointer;
    z-index: 1;
    transition: transform 0.25s var(--ease-out);
    &:hover { transform: scale(1.15); }
    &:active { transform: scale(0.95); }
    &:focus-visible { outline: 2px solid currentColor; outline-offset: 2px; }
  }

  .set-grid {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 40px;

    .left {
      padding-left: 40px;
      padding-bottom: 20px;
      display: flex;
      flex-direction: column;
      justify-content: space-between;

      .logo {
        transform: translateY(-8%);
        font-family: "Pacifico-Regular";
        padding-left: 22px;
        width: 100%;
        margin-bottom: 1.5rem;
        .bg { font-size: 5rem; }
        .sm { margin-left: 6px; font-size: 2rem; }
      }

      .version {
        display: flex;
        align-items: center;
        .num { font-size: 2rem; font-family: "Pacifico-Regular"; }
        .github {
          position: relative;
          display: inline-flex;
          margin-left: 12px;
          margin-top: 6px;
          transition: transform 0.3s;
          &:hover { transform: scale(1.2); }
          &::after {
            content: attr(data-tooltip);
            position: absolute;
            left: calc(100% + 10px);
            top: 50%;
            transform: translateY(-50%);
            padding: 5px 10px;
            border-radius: 4px;
            background: #ffffff60;
            color: #fff;
            font-size: 12px;
            white-space: nowrap;
            opacity: 0;
            pointer-events: none;
            transition: opacity 0.2s;
          }
          &:is(:hover, :focus-visible)::after { opacity: 1; }
        }
      }

      .update {
        margin-top: 30px;
        border-radius: 8px;
        overflow: hidden;
        .card-header {
          font-weight: bold;
          padding: 16px 20px;
          background-color: #ffffff30;
        }
        .upnote {
          padding: 20px;
          background-color: #ffffff10;
          overflow-y: auto;
          .uptext {
            display: flex;
            align-items: center;
            gap: 8px;
            padding-bottom: 14px;
            &:last-child { padding-bottom: 0; }
          }
        }
      }
    }

    .right {
      padding-right: 40px;
      display: flex;
      flex-direction: column;
      justify-content: center;
      .title {
        display: flex;
        align-items: center;
        gap: 6px;
        font-size: 18px;
        margin-bottom: 16px;
        .name { font: inherit; }
      }
    }
  }

  @media (max-width: 989px) {
    padding: 1.25rem;
    .close { top: 10px; right: 10px; }
    .set-grid {
      grid-template-columns: minmax(0, 1fr);
      gap: 0;
      .left { display: none; }
      .right {
        padding-right: 0;
        .title { padding-inline-end: 42px; }
      }
    }
  }
}
</style>
