<script lang="ts">
  import { ChevronLeft, ChevronRight } from "lucide-svelte";
  import { tick } from "svelte";
  import { pushLayer } from "../layers";
  import { dateBR } from "../ui";

  let {
    value = $bindable(""),
    label = "",
    invalid = false,
    onchange,
  }: {
    value?: string;
    label?: string;
    invalid?: boolean;
    onchange?: (value: string) => void;
  } = $props();
  let open = $state(false);
  let triggerEl: HTMLButtonElement | undefined = $state();
  let calendarEl: HTMLDivElement | undefined = $state();
  let pos = $state({ top: 0, left: 0, maxHeight: 300 });
  const base = $derived(
    /^\d{4}-\d{2}-\d{2}$/.test(value)
      ? new Date(`${value}T12:00:00Z`)
      : new Date(),
  );
  let viewYear = $state(0);
  let viewMonth = $state(0);

  function portal(node: HTMLElement) {
    document.body.appendChild(node);
    return {
      destroy() {
        node.remove();
      },
    };
  }

  function updatePosition() {
    if (!triggerEl || !calendarEl) return;
    const rect = triggerEl.getBoundingClientRect();
    const margin = 8;
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const width = 252;
    let left = rect.left;
    if (left + width > vw - margin) left = vw - margin - width;
    if (left < margin) left = margin;
    const height = Math.min(calendarEl.scrollHeight || 270, 320);
    const below = vh - rect.bottom - margin - 4;
    const above = rect.top - margin - 4;
    const up = below < height && above > below;
    const top = up
      ? Math.max(margin, rect.top - Math.min(height, above) - 4)
      : rect.bottom + 4;
    const maxHeight = Math.max(140, Math.min(320, up ? above : below));
    pos = { top, left, maxHeight };
  }

  function toggle() {
    if (open) {
      open = false;
      return;
    }
    viewYear = base.getUTCFullYear();
    viewMonth = base.getUTCMonth();
    open = true;
  }

  const days = $derived.by(() => {
    const first = new Date(Date.UTC(viewYear, viewMonth, 1));
    const start = first.getUTCDay();
    const total = new Date(Date.UTC(viewYear, viewMonth + 1, 0)).getUTCDate();
    const cells: (string | null)[] = Array.from({ length: start }, () => null);
    for (let d = 1; d <= total; d++)
      cells.push(
        `${viewYear}-${String(viewMonth + 1).padStart(2, "0")}-${String(d).padStart(2, "0")}`,
      );
    return cells;
  });
  const monthName = $derived(
    new Intl.DateTimeFormat("pt-BR", {
      month: "long",
      year: "numeric",
      timeZone: "UTC",
    }).format(new Date(Date.UTC(viewYear, viewMonth, 1))),
  );
  function shift(delta: number) {
    const next = new Date(Date.UTC(viewYear, viewMonth + delta, 1));
    viewYear = next.getUTCFullYear();
    viewMonth = next.getUTCMonth();
  }
  function pick(day: string) {
    value = day;
    open = false;
    onchange?.(day);
  }

  $effect(() => {
    if (!open) return;
    const off = pushLayer(() => (open = false));
    let raf = 0;
    const schedule = () => {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(updatePosition);
    };
    const onPointerDown = (event: PointerEvent) => {
      const target = event.target as Node;
      if (triggerEl?.contains(target) || calendarEl?.contains(target)) return;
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

<div class="date-wrap">
  <button
    bind:this={triggerEl}
    type="button"
    class="input date-btn"
    class:invalid
    aria-label={label}
    aria-haspopup="dialog"
    aria-expanded={open}
    onclick={toggle}
  >
    {value ? dateBR(value) : "dd/mm/aaaa"}
  </button>
  {#if open}
    <div
      bind:this={calendarEl}
      class="calendar"
      role="dialog"
      aria-label={label}
      style:top={`${pos.top}px`}
      style:left={`${pos.left}px`}
      style:max-height={`${pos.maxHeight}px`}
      use:portal
    >
      <div class="cal-head">
        <button
          type="button"
          aria-label="Mês anterior"
          onclick={() => shift(-1)}
        >
          <ChevronLeft size={16} aria-hidden="true" />
        </button>
        <strong>{monthName}</strong>
        <button type="button" aria-label="Próximo mês" onclick={() => shift(1)}>
          <ChevronRight size={16} aria-hidden="true" />
        </button>
      </div>
      <div class="cal-grid dow">
        {#each ["d", "s", "t", "q", "q", "s", "s"] as d, i (i)}<span>{d}</span
          >{/each}
      </div>
      <div class="cal-grid">
        {#each days as day, i (i)}
          {#if day}
            <button
              type="button"
              class:selected={day === value}
              onclick={() => pick(day)}
            >
              {Number(day.slice(8))}
            </button>
          {:else}
            <span></span>
          {/if}
        {/each}
      </div>
    </div>
  {/if}
</div>

<style>
  .date-wrap {
    position: relative;
  }
  .date-btn {
    width: 100%;
    text-align: left;
    cursor: pointer;
    font-variant-numeric: tabular-nums;
  }
  .calendar {
    position: fixed;
    z-index: 520;
    width: 252px;
    overflow-y: auto;
    overscroll-behavior: contain;
    background: var(--surface);
    border: 1px solid var(--border);
    border-radius: var(--r);
    padding: 10px;
    box-shadow: 0 6px 18px rgba(33, 26, 22, 0.14);
    animation: menu-settle 160ms var(--ease-natural);
    transform-origin: top;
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
  .cal-head {
    display: flex;
    align-items: center;
    justify-content: space-between;
    margin-bottom: 8px;
    text-transform: capitalize;
  }
  .cal-head button {
    border: 1px solid var(--border);
    background: var(--surface);
    width: 28px;
    height: 28px;
    border-radius: var(--r);
    cursor: pointer;
    color: var(--text);
  }
  .cal-head button:hover {
    background: var(--surface-alt);
    border-color: #cbbfb1;
  }
  .cal-grid {
    display: grid;
    grid-template-columns: repeat(7, 1fr);
    gap: 2px;
    text-align: center;
  }
  .cal-grid.dow {
    color: var(--muted);
    font-size: 11px;
    margin-bottom: 4px;
  }
  .cal-grid button {
    border: 0;
    background: none;
    height: 30px;
    border-radius: var(--r);
    cursor: pointer;
    font: inherit;
    color: var(--text);
    font-variant-numeric: tabular-nums;
  }
  .cal-grid button:hover {
    background: var(--surface-alt);
  }
  .cal-grid button.selected {
    background: var(--text);
    color: #fff;
    font-weight: 600;
  }
</style>
