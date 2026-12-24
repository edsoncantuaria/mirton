<script lang="ts">
  import type { Snippet } from "svelte";
  import { X } from "lucide-svelte";
  import { modalLayer } from "../layers";

  let {
    title,
    subtitle = "",
    t,
    onclose,
    children,
  }: {
    title: string;
    subtitle?: string;
    t: (s: string) => string;
    onclose: () => void;
    children: Snippet;
  } = $props();
</script>

<div
  class="overlay drawer-overlay"
  role="presentation"
  onclick={(event) => event.target === event.currentTarget && onclose()}
>
  <div
    class="drawer"
    role="dialog"
    aria-modal="true"
    aria-label={title}
    tabindex="-1"
    use:modalLayer={onclose}
  >
    <div class="drawer-head">
      <div class="drawer-title">
        <h2>{title}</h2>
        {#if subtitle}<p class="muted">{subtitle}</p>{/if}
      </div>
      <button
        type="button"
        class="icon-btn"
        aria-label={t("Fechar")}
        onclick={onclose}
      >
        <X size={16} aria-hidden="true" />
      </button>
    </div>
    <div class="drawer-body">
      {@render children()}
    </div>
  </div>
</div>

<style>
  .drawer-overlay {
    z-index: 80;
    display: flex;
    justify-content: flex-end;
    align-items: stretch;
    padding: 0;
  }
  .drawer {
    width: min(560px, 100vw);
    height: 100dvh;
    max-height: 100dvh;
    background: var(--surface);
    border-left: 1px solid var(--border);
    box-shadow: -8px 0 24px rgba(33, 26, 22, 0.14);
    display: flex;
    flex-direction: column;
    outline: none;
    animation: detail-settle 180ms var(--ease-natural);
  }
  .drawer-head {
    display: flex;
    align-items: flex-start;
    justify-content: space-between;
    gap: 12px;
    padding: 16px 18px 12px;
    border-bottom: 1px solid var(--border);
    flex: none;
  }
  .drawer-title {
    min-width: 0;
  }
  .drawer-head h2 {
    font-size: 17px;
    font-weight: 500;
    line-height: 1.25;
  }
  .drawer-head p {
    margin: 4px 0 0;
    font-size: 12px;
  }
  .drawer-body {
    flex: 1;
    min-height: 0;
    overflow-y: auto;
    overscroll-behavior: contain;
    padding: 16px 18px 28px;
  }
  @media (max-width: 720px) {
    .drawer {
      width: 100vw;
      border-left: 0;
    }
    .drawer-body {
      padding-bottom: 28px;
    }
  }
</style>
