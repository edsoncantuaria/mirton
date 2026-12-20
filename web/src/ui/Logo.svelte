<script lang="ts">
  import { Building2 } from "lucide-svelte";

  let { size = 20, word = true }: { size?: number; word?: boolean } = $props();
</script>

<span class="logo">
  <Building2 {size} strokeWidth={1.75} aria-hidden="true" />
  {#if word}<strong>Mirton</strong>{/if}
</span>

<style>
  .logo {
    display: inline-flex;
    align-items: center;
    gap: 8px;
    color: var(--text);
  }
  .logo :global(svg) {
    color: var(--accent);
    flex: none;
  }
  strong {
    font-weight: 600;
    font-size: 15px;
    letter-spacing: -0.01em;
  }
</style>
