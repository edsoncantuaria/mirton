<script lang="ts">
  import { ChevronDown, Plus } from "lucide-svelte";
  import { tick } from "svelte";
  import { pushLayer } from "../layers";

  interface Option {
    value: string;
    label: string;
  }
  let {
    value = $bindable(""),
    options,
    label = "",
    invalid = false,
    placeholder = "",
    create,
    onchange,
  }: {
    value?: string;
    options: Option[];
    label?: string;
    invalid?: boolean;
    placeholder?: string;
    create?: { label: string; run: () => Promise<string | void> | void };
    onchange?: (value: string) => void;
  } = $props();

  let open = $state(false);
  let creating = $state(false);
  let active = $state(-1);
  let triggerEl: HTMLButtonElement | undefined = $state();
  let menuEl: HTMLDivElement | undefined = $state();
  let pos = $state({ top: 0, left: 0, width: 200, maxHeight: 260 });
  const uid = `sel-${Math.random().toString(36).slice(2, 8)}`;

  const realOptions = $derived(options.filter((option) => option.value !== ""));
  const current = $derived(
    options.find((option) => option.value === value)?.label ??
      (value === "" ? placeholder : value),
  );
  const activeValue = $derived(realOptions[active]?.value ?? "");

  function portal(node: HTMLElement) {
    document.body.appendChild(node);
    return {
      destroy() {
        node.remove();
      },
    };
  }

  function updatePosition() {
    if (!triggerEl || !menuEl) return;
    const rect = triggerEl.getBoundingClientRect();
    const margin = 8;
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const width = Math.min(Math.max(rect.width, 200), vw - margin * 2);
    let left = rect.left;
    if (left + width > vw - margin) left = vw - margin - width;
    if (left < margin) left = margin;
    const desired = Math.min(menuEl.scrollHeight || 240, 280);
    const below = vh - rect.bottom - margin - 4;
    const above = rect.top - margin - 4;
    const up = below < Math.min(desired, 160) && above > below;
    const maxHeight = Math.max(96, Math.min(280, up ? above : below));
    const height = Math.min(desired, maxHeight);
    const top = up ? Math.max(margin, rect.top - height - 4) : rect.bottom + 4;
    pos = { top, left, width, maxHeight };
  }

  function toggleMenu() {
    if (open) {
      open = false;
      return;
    }
    open = true;
    const index = realOptions.findIndex((option) => option.value === value);
    active = index >= 0 ? index : realOptions.length ? 0 : -1;
  }

  function pick(option: Option) {
    value = option.value;
    open = false;
    onchange?.(option.value);
  }

  async function runCreate() {
    if (!create || creating) return;
    creating = true;
    open = false;
    try {
      const result = await create.run();
      if (typeof result === "string" && result) {
        value = result;
        onchange?.(result);
      }
    } finally {
      creating = false;
    }
  }

  function move(delta: number) {
    if (!realOptions.length) return;
    if (active < 0) {
      active = delta > 0 ? 0 : realOptions.length - 1;
      return;
    }
    active = (active + delta + realOptions.length) % realOptions.length;
  }

  function onKeydown(event: KeyboardEvent) {
    if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      event.preventDefault();
      if (!open) {
        toggleMenu();
        active = event.key === "ArrowDown" ? 0 : realOptions.length - 1;
      } else {
        move(event.key === "ArrowDown" ? 1 : -1);
      }
    } else if (event.key === "Home" && open) {
      event.preventDefault();
      active = realOptions.length ? 0 : -1;
    } else if (event.key === "End" && open) {
      event.preventDefault();
      active = realOptions.length ? realOptions.length - 1 : -1;
    } else if ((event.key === "Enter" || event.key === " ") && open) {
      event.preventDefault();
      if (active >= 0 && realOptions[active]) pick(realOptions[active]);
    }
  }

  $effect(() => {
    if (!open) return;
    // Esc desta camada fica acima do modal que a contém.
    const off = pushLayer(() => (open = false));
    let raf = 0;
    const reposition = () => updatePosition();
    const schedule = () => {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(reposition);
    };
    const onPointerDown = (event: PointerEvent) => {
      const target = event.target as Node;
      if (triggerEl?.contains(target) || menuEl?.contains(target)) return;
      open = false;
    };
    tick().then(schedule);
    window.addEventListener("resize", schedule);
    window.addEventListener("scroll", schedule, true);
    document.addEventListener("pointerdown", onPointerDown, true);
    return () => {
      off();
      cancelAnimationFrame(raf);
      window.removeEventListener("resize", schedule);
      window.removeEventListener("scroll", schedule, true);
      document.removeEventListener("pointerdown", onPointerDown, true);
    };
  });
</script>

<div class="select-wrap">
  <button
    bind:this={triggerEl}
    type="button"
    class="input select-btn"
    class:invalid
    aria-haspopup="listbox"
    aria-expanded={open}
    aria-label={label}
    onclick={toggleMenu}
    onkeydown={onKeydown}
    disabled={!options.length && !create}
  >
    <span class:placeholder={!current}>{current}</span>
    <span class="chev" class:open aria-hidden="true">
      <ChevronDown size={14} />
    </span>
  </button>
  {#if realOptions.length === 0 && create && !open}
    <div class="select-empty">
      <button
        type="button"
        class="btn btn-ghost create-inline"
        disabled={creating}
        onclick={(event) => {
          event.preventDefault();
          event.stopPropagation();
          void runCreate();
        }}
      >
        <Plus size={13} aria-hidden="true" />
        {create.label}
      </button>
    </div>
  {/if}
  {#if open}
    <div
      bind:this={menuEl}
      class="menu"
      role="listbox"
      aria-label={label}
      style:top={`${pos.top}px`}
      style:left={`${pos.left}px`}
      style:width={`${pos.width}px`}
      style:max-height={`${pos.maxHeight}px`}
      use:portal
    >
      {#if realOptions.length === 0}
        <div class="menu-empty">
          <span>{placeholder || label}</span>
          {#if create}
            <button
              type="button"
              class="btn btn-ghost create-inline"
              disabled={creating}
              onclick={(event) => {
                event.preventDefault();
                event.stopPropagation();
                void runCreate();
              }}
            >
              <Plus size={13} aria-hidden="true" />
              {create.label}
            </button>
          {/if}
        </div>
      {:else}
        {#each options as option (option.value)}
          <button
            type="button"
            role="option"
            id={`${uid}-${options.indexOf(option)}`}
            aria-selected={option.value === value}
            class:active={option.value === activeValue}
            class:selected={option.value === value}
            tabindex="-1"
            onclick={() => pick(option)}
            onmouseenter={() => {
              const realIndex = realOptions.findIndex(
                (item) => item.value === option.value,
              );
              if (realIndex >= 0) active = realIndex;
            }}
          >
            {option.label}
          </button>
        {/each}
        {#if create}
          <button
            type="button"
            class="menu-create"
            disabled={creating}
            onclick={(event) => {
              event.preventDefault();
              event.stopPropagation();
              void runCreate();
            }}
          >
            <Plus size={13} aria-hidden="true" />
            {create.label}
          </button>
        {/if}
      {/if}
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
  .select-btn:disabled {
    cursor: default;
  }
  .chev {
    display: grid;
    flex: none;
    color: var(--muted);
    transition: transform 140ms var(--ease-natural);
  }
  .chev.open {
    transform: rotate(180deg);
  }
  .select-btn span:first-child {
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .placeholder {
    color: var(--muted);
  }
  .select-empty {
    margin-top: 6px;
  }
  .create-inline {
    height: 30px;
    padding: 0 10px;
    font-size: 12px;
  }
  .menu {
    position: fixed;
    z-index: 500;
    overflow-y: auto;
    background: var(--surface);
    border: 1px solid var(--border);
    border-radius: var(--r);
    padding: 4px;
    box-shadow: 0 6px 18px rgba(33, 26, 22, 0.14);
    transform-origin: top;
    animation: menu-settle 160ms var(--ease-natural);
    overscroll-behavior: contain;
  }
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
  .menu button:hover,
  .menu button.active {
    background: var(--surface-alt);
  }
  .menu button.active {
    border-left-color: var(--accent);
    color: var(--accent);
    font-weight: 600;
  }
  .menu button.selected {
    font-weight: 600;
  }
  .menu-empty {
    display: grid;
    gap: 8px;
    padding: 10px;
    color: var(--muted);
    font-size: 12px;
  }
  .menu-create {
    display: flex !important;
    align-items: center;
    gap: 6px;
    margin-top: 4px;
    border-top: 1px solid var(--border) !important;
    border-radius: 0 !important;
    color: var(--accent) !important;
    font-weight: 600;
  }
</style>
