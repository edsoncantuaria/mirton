<script lang="ts">
  import { NAV, type Section } from "./nav";

  let {
    section = $bindable(),
    t,
  }: { section: Section; t: (s: string) => string } = $props();
  let moreOpen = $state(false);
</script>

<nav class="bottom-bar" aria-label={t("Navegação")}>
  {#each NAV.slice(0, 4) as item (item.id)}
    <button
      class:active={section === item.id}
      onclick={() => (section = item.id)}
    >
      <svg
        width="18"
        height="18"
        viewBox="0 0 24 24"
        fill="none"
        aria-hidden="true"
        ><path
          d={item.icon}
          stroke="currentColor"
          stroke-width="1.65"
          stroke-linejoin="round"
          stroke-linecap="round"
        /></svg
      >
      <span>{t(item.label)}</span>
    </button>
  {/each}
  <button
    class:active={NAV.slice(4).some((n) => n.id === section)}
    onclick={() => (moreOpen = true)}
  >
    <svg
      width="18"
      height="18"
      viewBox="0 0 24 24"
      fill="none"
      aria-hidden="true"
      ><circle cx="5" cy="12" r="1.6" fill="currentColor" /><circle
        cx="12"
        cy="12"
        r="1.6"
        fill="currentColor"
      /><circle cx="19" cy="12" r="1.6" fill="currentColor" /></svg
    >
    <span>{t("Mais")}</span>
  </button>
</nav>
{#if moreOpen}
  <div class="overlay" role="presentation" onclick={() => (moreOpen = false)}>
    <div
      class="modal more-modal"
      role="dialog"
      aria-label={t("Mais")}
      onclick={(e) => e.stopPropagation()}
      onkeydown={(e) => e.key === "Escape" && (moreOpen = false)}
      tabindex="-1"
    >
      <div class="modal-head">
        <h2>{t("Mais")}</h2>
        <button
          class="icon-btn"
          aria-label={t("Fechar")}
          onclick={() => (moreOpen = false)}>×</button
        >
      </div>
      <div class="more-grid">
        {#each NAV.slice(4) as item (item.id)}
          <button
            class="btn btn-ghost"
            onclick={() => {
              section = item.id;
              moreOpen = false;
            }}>{t(item.label)}</button
          >
        {/each}
      </div>
    </div>
  </div>
{/if}

<style>
  .bottom-bar {
    display: none;
  }
  .more-grid {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 8px;
  }
  .more-grid .btn {
    justify-content: center;
    min-height: 44px;
  }
  @media (max-width: 720px) {
    .bottom-bar {
      display: grid;
      grid-template-columns: repeat(5, 1fr);
      position: fixed;
      left: 0;
      right: 0;
      bottom: 0;
      background: var(--petrol);
      border-top: 1px solid var(--petrol-deep);
      z-index: 40;
      padding-bottom: env(safe-area-inset-bottom);
    }
    .bottom-bar button {
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      gap: 3px;
      padding: 8px 2px 7px;
      border: 0;
      border-top: 3px solid transparent;
      background: none;
      color: var(--ivory);
      font-size: 10px;
      font-weight: 500;
      cursor: pointer;
      min-height: 54px;
    }
    .bottom-bar button.active {
      color: var(--orange-soft);
      border-top-color: var(--orange);
      background: rgba(232, 106, 51, 0.14);
      font-weight: 700;
    }
    .bottom-bar button.active svg {
      color: var(--orange);
    }
  }
</style>
