<script lang="ts">
  let { size = 22 }: { size?: number } = $props();
</script>

<svg
  width={size}
  height={size}
  viewBox="0 0 24 24"
  fill="none"
  aria-hidden="true"
  class="logo"
>
  <rect
    x="3"
    y="4"
    width="18"
    height="16"
    stroke="currentColor"
    stroke-width="1.7"
  />
  <path
    d="M3 12h9V4M12 12v8M12 16h9"
    stroke="var(--accent)"
    stroke-width="1.7"
  />
  <circle cx="17.5" cy="8" r="1.4" fill="var(--accent)" />
</svg>

<style>
  .logo {
    flex: none;
    color: var(--text);
  }
</style>
