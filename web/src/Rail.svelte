<script lang="ts">
  import { NAV, type Section } from "./nav";
  import Logo from "./ui/Logo.svelte";

  let {
    section = $bindable(),
    t,
  }: { section: Section; t: (s: string) => string } = $props();
</script>

<nav class="rail" aria-label={t("Navegação")}>
  <div class="rail-logo"><Logo size={26} /></div>
  {#each NAV as item (item.id)}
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
  @media (max-width: 720px) {
    .rail {
      display: none;
    }
  }
</style>
