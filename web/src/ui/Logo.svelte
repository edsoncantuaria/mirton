<script lang="ts">
  import { MapPinHouse } from "lucide-svelte";

  let { size = 20, word = true }: { size?: number; word?: boolean } = $props();
</script>

<span class="logo">
  <span class="mark" style="--s: {size + 12}px">
    <MapPinHouse size={size - 2} strokeWidth={1.75} aria-hidden="true" />
  </span>
  {#if word}<strong>MIRTON</strong>{/if}
</span>

<style>
  .logo {
    display: inline-flex;
    align-items: center;
    gap: 10px;
    color: var(--text);
  }
  .mark {
    width: var(--s);
    height: var(--s);
    display: grid;
    place-items: center;
    background: var(--accent);
    color: #fff;
    clip-path: polygon(0 0, 100% 0, 100% 72%, 72% 100%, 0 100%);
    flex: none;
  }
  strong {
    font-family: var(--font-display);
    font-weight: 500;
    font-size: 15px;
    letter-spacing: 0.22em;
  }
</style>
