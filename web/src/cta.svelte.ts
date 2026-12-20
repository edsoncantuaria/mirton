import { untrack } from "svelte";

/** Executa `run` a cada clique no CTA primário do masthead (contador `tick`). */
export function onCta(tick: () => number, run: () => void): void {
  let seen = untrack(tick);
  $effect(() => {
    const now = tick();
    if (now === seen) return;
    seen = now;
    untrack(run);
  });
}
