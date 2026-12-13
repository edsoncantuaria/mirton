<script lang="ts">
  import { MORE_NAV, PRIMARY_NAV, type Section } from "./nav";
  import Logo from "./ui/Logo.svelte";

  let {
    section = $bindable(),
    t,
  }: { section: Section; t: (s: string) => string } = $props();
  let moreOpen = $state(false);
</script>

<nav class="rail" aria-label={t("Navegação")}>
  <div class="rail-logo"><Logo size={26} /></div>
  {#each PRIMARY_NAV as item (item.id)}
    <button
      class="rail-item"
      class:active={section === item.id}
      onclick={() => (section = item.id)}
    >
      <svg
        width="18"
        height="18"
        viewBox="0 0 24 24"
        fill="none"
        aria-hidden="true"
      >
        <path
          d={item.icon}
          stroke="currentColor"
          stroke-width="1.6"
          stroke-linejoin="round"
          stroke-linecap="round"
        />
      </svg>
      <span>{t(item.label)}</span>
    </button>
  {/each}
  <span class="rail-more">
    <button
      class="rail-item"
      class:active={MORE_NAV.some((n) => n.id === section)}
      aria-haspopup="menu"
      aria-expanded={moreOpen}
      onclick={() => (moreOpen = !moreOpen)}
    >
      <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true"
        ><circle cx="5" cy="12" r="1.6" fill="currentColor" /><circle
          cx="12"
          cy="12"
          r="1.6"
          fill="currentColor"
        /><circle cx="19" cy="12" r="1.6" fill="currentColor" /></svg
      >
      <span>{t("Mais")}</span>
    </button>
    {#if moreOpen}
      <span class="rail-menu" role="menu">
        {#each MORE_NAV as item (item.id)}
          <button
            role="menuitem"
            class:active={section === item.id}
            onclick={() => {
              section = item.id;
              moreOpen = false;
            }}>{t(item.label)}</button
          >
        {/each}
      </span>
    {/if}
  </span>
</nav>

<style>
  .rail {
    width: 76px;
    flex: none;
    background: var(--surface);
    border-right: 1px solid var(--border);
    display: flex;
    flex-direction: column;
    align-items: stretch;
    padding: 12px 0;
    position: sticky;
    top: 0;
    height: 100vh;
    overflow-y: auto;
  }
  .rail-logo {
    display: grid;
    place-items: center;
    padding-bottom: 14px;
    border-bottom: 1px solid var(--border);
    margin-bottom: 8px;
  }
  .rail-item {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 3px;
    padding: 8px 2px;
    border: 0;
    border-left: 2px solid transparent;
    background: none;
    color: var(--muted);
    cursor: pointer;
    font-size: 10px;
    font-weight: 500;
  }
  .rail-item:hover {
    color: var(--text);
    background: var(--bg);
  }
  .rail-item.active {
    color: var(--accent);
    border-left-color: var(--accent);
    font-weight: 600;
  }
  .rail-more {
    position: relative;
    display: grid;
  }
  .rail-menu {
    position: absolute;
    left: calc(100% + 6px);
    bottom: 0;
    z-index: 60;
    background: var(--surface);
    border: 1px solid var(--border);
    border-radius: 6px;
    box-shadow: 0 8px 24px rgba(26, 29, 33, 0.1);
    padding: 4px;
    min-width: 180px;
    display: grid;
  }
  .rail-menu button {
    background: none;
    border: 0;
    text-align: left;
    padding: 8px 10px;
    border-radius: 4px;
    font: inherit;
    min-height: 36px;
    color: var(--text);
  }
  .rail-menu button.active {
    font-weight: 600;
    box-shadow: inset 2px 0 0 var(--accent);
  }
  @media (max-width: 720px) {
    .rail {
      display: none;
    }
  }
</style>
