<script lang="ts">
  import { ChevronLeft, ChevronRight } from "lucide-svelte";
  import { dateBR } from "../ui";

  let {
    value = $bindable(""),
    label = "",
    invalid = false,
  }: { value?: string; label?: string; invalid?: boolean } = $props();
  let open = $state(false);
  const base = $derived(
    /^\d{4}-\d{2}-\d{2}$/.test(value)
      ? new Date(`${value}T12:00:00Z`)
      : new Date(),
  );
  let viewYear = $state(0);
  let viewMonth = $state(0);
  function toggle() {
    viewYear = base.getUTCFullYear();
    viewMonth = base.getUTCMonth();
    open = !open;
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
</script>

<div class="date-wrap">
  <button
    type="button"
    class="input date-btn"
    class:invalid
    aria-label={label}
    onclick={toggle}
    onblur={() => setTimeout(() => (open = false), 180)}
  >
    {value ? dateBR(value) : "dd/mm/aaaa"}
  </button>
  {#if open}
    <div class="calendar">
      <div class="cal-head">
        <button
          type="button"
          aria-label="Mês anterior"
          onmousedown={(e) => {
            e.preventDefault();
            shift(-1);
          }}><ChevronLeft size={16} aria-hidden="true" /></button
        >
        <strong>{monthName}</strong>
        <button
          type="button"
          aria-label="Próximo mês"
          onmousedown={(e) => {
            e.preventDefault();
            shift(1);
          }}><ChevronRight size={16} aria-hidden="true" /></button
        >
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
              onmousedown={(e) => {
                e.preventDefault();
                value = day;
                open = false;
              }}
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
    position: absolute;
    z-index: 60;
    top: calc(100% + 4px);
    left: 0;
    width: 252px;
    background: var(--surface);
    border: 1px solid var(--border);
    border-radius: var(--r);
    padding: 10px;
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
    transition:
      background-color 140ms ease,
      border-color 140ms ease;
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
    background: var(--bg);
  }
  .cal-grid button.selected {
    background: var(--text);
    color: #fff;
    font-weight: 600;
  }
</style>
