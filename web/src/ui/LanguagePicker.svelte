<script lang="ts">
  import { Check, ChevronDown } from "lucide-svelte";
  import flagBr from "../assets/flags/br.svg";
  import flagUs from "../assets/flags/us.svg";
  import flagEs from "../assets/flags/es.svg";
  import { pushLayer } from "../layers";

  let {
    value,
    label,
    onchange,
  }: {
    value: string;
    label: string;
    onchange: (v: string) => void;
  } = $props();

  const options = [
    { value: "pt-BR", code: "PT", name: "Português (Brasil)", flag: flagBr },
    { value: "en", code: "EN", name: "English (United States)", flag: flagUs },
    { value: "es", code: "ES", name: "Español (España)", flag: flagEs },
  ];
  let open = $state(false);
  let rootEl: HTMLDivElement | undefined = $state();
  const current = $derived(
    options.find((o) => o.value === value) ?? options[0],
  );

  function closeOutside(e: PointerEvent) {
    if (rootEl && !rootEl.contains(e.target as Node)) open = false;
  }
  function pick(v: string) {
    onchange(v);
    open = false;
  }
  $effect(() => {
    if (!open) return;
    const off = pushLayer(() => (open = false));
    document.addEventListener("pointerdown", closeOutside, true);
    return () => {
      off();
      document.removeEventListener("pointerdown", closeOutside, true);
    };
  });
</script>

<div class="lang-picker" bind:this={rootEl}>
  <button
    type="button"
    class="lang-btn"
    aria-label="{label}: {current.name}"
    aria-haspopup="listbox"
    aria-expanded={open}
    onclick={() => (open = !open)}
  >
    <img class="lang-flag" src={current.flag} alt="" aria-hidden="true" />
    <span>{current.code}</span>
    <span aria-hidden="true" class="lang-chev"><ChevronDown size={14} /></span>
  </button>
  {#if open}
    <div class="lang-menu" role="listbox" aria-label={label}>
      {#each options as o (o.value)}
        <button
          type="button"
          role="option"
          aria-selected={o.value === value}
          aria-label={o.name}
          class="lang-opt"
          class:active={o.value === value}
          onclick={() => pick(o.value)}
        >
          <img class="lang-flag" src={o.flag} alt="" aria-hidden="true" />
          <span>{o.code}</span>
          {#if o.value === value}
            <span aria-hidden="true" class="lang-check"
              ><Check size={14} /></span
            >
          {/if}
        </button>
      {/each}
    </div>
  {/if}
</div>
