<script lang="ts">
  let {
    tabs,
    active = $bindable(),
    t,
    ariaLabel = "",
  }: {
    tabs: { id: string; label: string }[];
    active: string;
    t: (s: string) => string;
    ariaLabel?: string;
  } = $props();

  function onKeydown(event: KeyboardEvent, index: number) {
    if (!["ArrowRight", "ArrowLeft", "Home", "End"].includes(event.key)) return;
    event.preventDefault();
    let next = index;
    if (event.key === "ArrowRight") next = (index + 1) % tabs.length;
    else if (event.key === "ArrowLeft")
      next = (index - 1 + tabs.length) % tabs.length;
    else if (event.key === "Home") next = 0;
    else next = tabs.length - 1;
    active = tabs[next].id;
    const container = (event.currentTarget as HTMLElement).parentElement;
    const buttons =
      container?.querySelectorAll<HTMLButtonElement>('[role="tab"]');
    buttons?.[next]?.focus();
  }
</script>

<div class="tabs" role="tablist" aria-label={ariaLabel || undefined}>
  {#each tabs as tab, index (tab.id)}
    <button
      type="button"
      role="tab"
      id={`tab-${tab.id}`}
      aria-selected={active === tab.id}
      tabindex={active === tab.id ? 0 : -1}
      class:active={active === tab.id}
      onclick={() => (active = tab.id)}
      onkeydown={(event) => onKeydown(event, index)}
    >
      {t(tab.label)}
    </button>
  {/each}
</div>

<style>
  .tabs {
    display: flex;
    gap: 2px;
    border-bottom: 1px solid var(--border);
    margin-bottom: 14px;
    overflow-x: auto;
    scrollbar-width: none;
  }
  .tabs::-webkit-scrollbar {
    display: none;
  }
  .tabs button {
    position: relative;
    border: 0;
    background: none;
    padding: 10px 14px;
    min-height: 40px;
    font: inherit;
    font-weight: 500;
    color: var(--muted);
    cursor: pointer;
    white-space: nowrap;
  }
  .tabs button::after {
    content: "";
    position: absolute;
    left: 14px;
    right: 14px;
    bottom: 0;
    height: 2px;
    background: var(--accent);
    transform: scaleX(0);
    transform-origin: left;
    transition: transform 220ms var(--ease-natural);
  }
  .tabs button:hover {
    color: var(--text);
  }
  .tabs button.active {
    color: var(--text);
    font-weight: 600;
  }
  .tabs button.active::after {
    transform: scaleX(1);
  }
</style>
