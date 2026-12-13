<script lang="ts">
  let {
    size = 24,
    variant = "light",
  }: { size?: number; variant?: "light" | "dark" } = $props();
</script>

<svg
  width={size}
  height={size}
  viewBox="0 0 28 28"
  fill="none"
  aria-hidden="true"
  class="logo {variant}"
>
  {#if variant === "light"}
    <rect x="1" y="1" width="26" height="26" rx="3" fill="var(--petrol)" />
  {:else}
    <rect
      x="1.5"
      y="1.5"
      width="25"
      height="25"
      rx="2.5"
      stroke="rgba(242, 235, 217, 0.35)"
      stroke-width="1"
    />
  {/if}
  <path
    d="M6 6h16v16h-5.5M11.5 22H6V6M6 13.5h8.5V6M14.5 13.5v3.5"
    stroke="var(--ivory)"
    stroke-width="1.65"
    stroke-linecap="square"
    stroke-linejoin="miter"
  />
  <path
    d="M11.5 22a5 5 0 0 1 5-5"
    stroke="var(--orange)"
    stroke-width="1.45"
    stroke-dasharray="2.1 1.6"
  />
  <path
    d="M16.5 22v-5"
    stroke="var(--orange)"
    stroke-width="1.75"
    stroke-linecap="square"
  />
  <circle cx="18.5" cy="9.5" r="1.25" fill="var(--orange)" />
</svg>

<style>
  .logo {
    flex: none;
    display: block;
  }
</style>
