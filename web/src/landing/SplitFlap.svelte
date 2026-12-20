<script lang="ts">
  // Palheta mecânica: cada célula percorre o alfabeto até a letra final.
  let {
    text,
    run,
    delay = 0,
  }: { text: string; run: boolean; delay?: number } = $props();

  const SET = " ABCDEFGHIJKLMNOPQRSTUVWXYZÇÃÉÍÓÚ0123456789/·";
  const reduced =
    typeof matchMedia !== "undefined" &&
    matchMedia("(prefers-reduced-motion: reduce)").matches;
  // svelte-ignore state_referenced_locally
  let shown = $state<string[]>(reduced ? [...text] : [...text].map(() => " "));
  // svelte-ignore state_referenced_locally
  let flip = $state<number[]>([...text].map(() => 0));
  let started = false;

  $effect(() => {
    if (!run || started) return;
    started = true;
    if (reduced) {
      shown = [...text];
      return;
    }
    const timers: ReturnType<typeof setTimeout>[] = [];
    [...text].forEach((target, i) => {
      const end = Math.max(0, SET.indexOf(target));
      const steps = Math.min(end, 14 + (i % 4) * 2);
      const from = end - steps;
      for (let k = 0; k <= steps; k++) {
        timers.push(
          setTimeout(
            () => {
              shown[i] = k === steps ? target : SET[from + k];
              flip[i] += 1;
            },
            delay + i * 55 + k * 38,
          ),
        );
      }
    });
    return () => timers.forEach(clearTimeout);
  });
</script>

<span class="flap" role="img" aria-label={text}>
  {#each shown as ch, i (i)}
    <span class="cell" aria-hidden="true">
      {#key flip[i]}<span class="face">{ch === " " ? "\u00a0" : ch}</span>{/key}
    </span>
  {/each}
</span>

<style>
  .flap {
    display: inline-flex;
    gap: 3px;
    flex-wrap: wrap;
  }
  .cell {
    position: relative;
    display: inline-grid;
    place-items: center;
    width: 1.05em;
    height: 1.5em;
    background: var(--ink);
    color: #f5f1ec;
    font-family: var(--font-display);
    font-weight: 500;
    font-size: inherit;
    perspective: 220px;
    overflow: hidden;
  }
  .cell::after {
    content: "";
    position: absolute;
    left: 0;
    right: 0;
    top: 50%;
    height: 1px;
    background: rgba(245, 241, 236, 0.22);
  }
  .face {
    display: block;
    transform-origin: 50% 50%;
    animation: flap 120ms cubic-bezier(0.3, 0.7, 0.4, 1);
  }
  @keyframes flap {
    from {
      transform: rotateX(-80deg);
      opacity: 0.4;
    }
    to {
      transform: rotateX(0);
      opacity: 1;
    }
  }
</style>
