<script lang="ts">
  import { ChevronDown } from "lucide-svelte";
  interface Option {
    value: string;
    label: string;
  }
  let {
    value = $bindable(""),
    options,
    label = "",
    invalid = false,
    onchange,
  }: {
    value?: string;
    options: Option[];
    label?: string;
    invalid?: boolean;
    onchange?: (value: string) => void;
  } = $props();
  let open = $state(false);
  const current = $derived(
    options.find((o) => o.value === value)?.label ?? options[0]?.label ?? "",
  );
  function pick(option: Option) {
    value = option.value;
    open = false;
    onchange?.(option.value);
  }
</script>

<div class="select-wrap">
  <button
    type="button"
    class="input select-btn"
    class:invalid
    aria-haspopup="listbox"
    aria-expanded={open}
    aria-label={label}
    onclick={() => (open = !open)}
    onblur={() => setTimeout(() => (open = false), 150)}
  >
    <span>{current}</span>
    <span class="chev" class:open aria-hidden="true">
      <ChevronDown size={14} />
    </span>
  </button>
  {#if open}
    <div class="menu" role="listbox">
      {#each options as option (option.value)}
        <button
          type="button"
          role="option"
          aria-selected={option.value === value}
          class:active={option.value === value}
          onmousedown={(e) => {
            e.preventDefault();
            pick(option);
          }}
        >
          {option.label}
        </button>
      {/each}
    </div>
  {/if}
</div>

<style>
  .select-wrap {
    position: relative;
    min-width: 0;
  }
  .select-btn {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 8px;
    width: 100%;
    text-align: left;
    cursor: pointer;
  }
  .chev {
    display: grid;
    flex: none;
    color: var(--muted);
    transition: transform 140ms ease;
  }
  .chev.open {
    transform: rotate(180deg);
  }
  .select-btn span:first-child {
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .menu {
    position: absolute;
    z-index: 60;
    top: calc(100% + 4px);
    left: 0;
    right: 0;
    max-height: 240px;
    overflow: auto;
    background: var(--surface);
    border: 1px solid var(--border);
    border-radius: var(--r);
    padding: 4px;
    transform-origin: top;
    animation: menu-settle 160ms cubic-bezier(0.22, 1, 0.36, 1);
  }
  /* Lista do combobox assenta no quadro, saindo de trás do gatilho */
  @keyframes menu-settle {
    from {
      opacity: 0;
      transform: translateY(-4px);
    }
    to {
      opacity: 1;
      transform: translateY(0);
    }
  }
  .menu button {
    display: block;
    width: 100%;
    text-align: left;
    padding: 7px 8px;
    border: 0;
    border-left: 2px solid transparent;
    background: none;
    font: inherit;
    color: var(--text);
    cursor: pointer;
    border-radius: var(--r);
  }
  .menu button:hover {
    background: var(--surface-alt);
  }
  .menu button.active {
    border-left-color: var(--accent);
    color: var(--accent);
    font-weight: 600;
  }
</style>
