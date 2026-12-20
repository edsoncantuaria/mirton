<script lang="ts">
  import { Ellipsis } from "lucide-svelte";
  import { MORE_NAV, PRIMARY_NAV, type Section } from "./nav";
  import Logo from "./ui/Logo.svelte";

  let {
    section = $bindable(),
    t,
  }: { section: Section; t: (s: string) => string } = $props();
  let moreOpen = $state(false);
</script>

<nav class="rail" aria-label={t("Navegação")}>
  <div class="rail-logo" title="Mirton">
    <Logo size={22} word={false} />
  </div>
  {#each PRIMARY_NAV as item (item.id)}
    <button
      class="rail-item"
      class:active={section === item.id}
      onclick={() => (section = item.id)}
    >
      <item.icon size={18} strokeWidth={1.75} aria-hidden="true" />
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
      <Ellipsis size={18} strokeWidth={1.75} aria-hidden="true" />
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
            }}
          >
            <item.icon size={16} strokeWidth={1.75} aria-hidden="true" />
            {t(item.label)}
          </button>
        {/each}
      </span>
    {/if}
  </span>
</nav>

<style>
  .rail {
    width: 68px;
    flex: none;
    background: var(--surface);
    border-right: 1px solid var(--border);
    display: flex;
    flex-direction: column;
    align-items: stretch;
    padding: 10px 0;
    position: sticky;
    top: 0;
    height: 100vh;
    overflow-y: auto;
    z-index: 30;
  }
  .rail-logo {
    display: grid;
    place-items: center;
    height: 36px;
    margin-bottom: 8px;
  }
  .rail-item {
    position: relative;
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 3px;
    padding: 9px 2px;
    border: 0;
    background: none;
    color: var(--muted);
    cursor: pointer;
    font-size: 10px;
    font-weight: 500;
    transition:
      background-color 140ms ease,
      color 140ms ease;
  }
  .rail-item::before {
    content: "";
    position: absolute;
    left: 0;
    top: 8px;
    bottom: 8px;
    width: 2px;
    background: var(--accent);
    opacity: 0;
    transform: scaleY(0.4);
    transition:
      transform 160ms ease,
      opacity 160ms ease;
  }
  .rail-item:hover {
    color: var(--text);
    background: var(--surface-alt);
  }
  .rail-item.active {
    background: var(--surface-alt);
    color: var(--text);
  }
  .rail-item.active::before {
    opacity: 1;
    transform: scaleY(1);
  }
  .rail-more {
    position: relative;
    display: grid;
  }
  .rail-menu {
    position: fixed;
    left: 74px;
    bottom: 16px;
    z-index: 70;
    background: var(--surface);
    border: 1px solid var(--border);
    border-radius: 6px;
    box-shadow: 0 4px 12px rgba(26, 29, 33, 0.1);
    padding: 4px;
    min-width: 184px;
    display: grid;
  }
  .rail-menu button {
    display: flex;
    align-items: center;
    gap: 8px;
    background: none;
    border: 0;
    text-align: left;
    padding: 8px 10px;
    border-radius: 4px;
    font: inherit;
    min-height: 34px;
    color: var(--text);
    cursor: pointer;
  }
  .rail-menu button:hover {
    background: var(--surface-alt);
  }
  .rail-menu button.active {
    font-weight: 600;
    background: var(--surface-alt);
    box-shadow: inset 2px 0 0 var(--accent);
  }
  @media (max-width: 720px) {
    .rail {
      display: none;
    }
  }
</style>
