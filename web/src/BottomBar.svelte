<script lang="ts">
  import { Ellipsis, X } from "lucide-svelte";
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
      <item.icon size={18} strokeWidth={1.75} aria-hidden="true" />
      <span>{t(item.label)}</span>
    </button>
  {/each}
  <button
    class:active={NAV.slice(4).some((n) => n.id === section)}
    onclick={() => (moreOpen = true)}
  >
    <Ellipsis size={18} strokeWidth={1.75} aria-hidden="true" />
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
          onclick={() => (moreOpen = false)}
          ><X size={16} aria-hidden="true" /></button
        >
      </div>
      <div class="more-grid">
        {#each NAV.slice(4) as item (item.id)}
          <button
            class="btn btn-ghost"
            onclick={() => {
              section = item.id;
              moreOpen = false;
            }}
          >
            <item.icon size={16} strokeWidth={1.75} aria-hidden="true" />
            {t(item.label)}
          </button>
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
    gap: 8px;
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
      background: var(--surface);
      border-top: 1px solid var(--border);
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
      color: var(--muted);
      font-size: 10px;
      font-weight: 500;
      cursor: pointer;
      min-height: 54px;
    }
    .bottom-bar button.active {
      color: var(--text);
      border-top-color: var(--accent);
      background: var(--surface-alt);
    }
  }
</style>
