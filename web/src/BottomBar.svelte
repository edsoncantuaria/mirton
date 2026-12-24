<script lang="ts">
  import { Ellipsis, X } from "lucide-svelte";
  import { modalLayer } from "./layers";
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
      type="button"
      class:active={section === item.id}
      aria-current={section === item.id ? "page" : undefined}
      onclick={() => (section = item.id)}
    >
      <item.icon size={18} strokeWidth={1.75} aria-hidden="true" />
      <span>{t(item.label)}</span>
    </button>
  {/each}
  <button
    type="button"
    class:active={NAV.slice(4).some((n) => n.id === section)}
    aria-haspopup="dialog"
    aria-expanded={moreOpen}
    onclick={() => (moreOpen = true)}
  >
    <Ellipsis size={18} strokeWidth={1.75} aria-hidden="true" />
    <span>{t("Mais")}</span>
  </button>
</nav>
{#if moreOpen}
  <div
    class="overlay"
    role="presentation"
    onclick={(event) =>
      event.target === event.currentTarget && (moreOpen = false)}
  >
    <div
      class="modal more-modal"
      role="dialog"
      aria-modal="true"
      aria-label={t("Mais")}
      tabindex="-1"
      use:modalLayer={() => (moreOpen = false)}
    >
      <div class="modal-head">
        <h2>{t("Mais")}</h2>
        <button
          type="button"
          class="icon-btn"
          aria-label={t("Fechar")}
          onclick={() => (moreOpen = false)}
          ><X size={16} aria-hidden="true" /></button
        >
      </div>
      <div class="modal-body">
        <div class="more-grid">
          {#each NAV.slice(4) as item (item.id)}
            <button
              type="button"
              class="btn btn-ghost"
              class:active={section === item.id}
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
  </div>
{/if}

<style>
  .bottom-bar {
    display: none;
  }
  .more-modal {
    width: min(420px, 100%);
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
  .more-grid .btn.active {
    border-color: var(--accent);
    color: var(--accent);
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
