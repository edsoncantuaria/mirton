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
  <div class="rail-logo">
    <Logo size={28} variant="dark" />
    <span class="rail-code" aria-hidden="true">ALVRA</span>
  </div>
  {#each PRIMARY_NAV as item (item.id)}
    <button
      class="rail-item"
      class:active={section === item.id}
      onclick={() => (section = item.id)}
    >
      <span class="rail-bar" aria-hidden="true"></span>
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
          stroke-width="1.65"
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
      <span class="rail-bar" aria-hidden="true"></span>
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
    background: var(--petrol);
    border-right: 1px solid var(--petrol-deep);
    display: flex;
    flex-direction: column;
    align-items: stretch;
    padding: 12px 0;
    position: sticky;
    top: 0;
    height: 100vh;
    overflow-y: auto;
    z-index: 30;
  }
  .rail-logo {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 5px;
    padding-bottom: 12px;
    border-bottom: 1px solid rgba(242, 235, 217, 0.18);
    margin: 0 8px 8px;
  }
  .rail-code {
    font-size: 9px;
    font-weight: 700;
    letter-spacing: 0.16em;
    color: var(--ivory-muted);
  }
  .rail-item {
    position: relative;
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 4px;
    padding: 9px 4px;
    border: 0;
    background: none;
    color: var(--ivory);
    cursor: pointer;
    font-size: 10px;
    font-weight: 500;
    letter-spacing: 0.02em;
    transition:
      background-color 140ms ease,
      color 140ms ease;
  }
  .rail-bar {
    position: absolute;
    left: 0;
    top: 6px;
    bottom: 6px;
    width: 3px;
    background: var(--orange);
    border-radius: 0 2px 2px 0;
    opacity: 0;
    transform: scaleY(0.35);
    transition:
      transform 180ms cubic-bezier(0.22, 1, 0.36, 1),
      opacity 160ms ease;
  }
  .rail-item:hover {
    color: var(--ivory);
    background: var(--petrol-soft);
  }
  .rail-item.active {
    background: rgba(232, 106, 51, 0.14);
    color: var(--orange-soft);
    font-weight: 700;
  }
  .rail-item.active svg {
    color: var(--orange);
  }
  .rail-item.active .rail-bar {
    opacity: 1;
    transform: scaleY(1);
  }
  .rail-more {
    position: relative;
    display: grid;
  }
  .rail-menu {
    position: fixed;
    left: 82px;
    bottom: 16px;
    z-index: 70;
    background: var(--surface);
    border: 1px solid var(--border);
    border-top: 2px solid var(--orange);
    border-radius: 4px;
    box-shadow: 0 12px 28px rgba(5, 40, 39, 0.24);
    padding: 4px;
    min-width: 184px;
    display: grid;
  }
  .rail-menu button {
    background: none;
    border: 0;
    text-align: left;
    padding: 8px 10px;
    border-radius: 3px;
    font: inherit;
    min-height: 36px;
    color: var(--text);
    cursor: pointer;
  }
  .rail-menu button:hover {
    background: var(--surface-alt);
  }
  .rail-menu button.active {
    font-weight: 700;
    background: var(--surface-alt);
    box-shadow: inset 3px 0 0 var(--orange);
    color: var(--petrol);
  }
  @media (max-width: 720px) {
    .rail {
      display: none;
    }
  }
</style>
