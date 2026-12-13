<script lang="ts">
  let {
    value = $bindable(""),
    label,
    t,
  }: { value?: string; label: string; t: (s: string) => string } = $props();
  let input: HTMLInputElement;
  let error = $state("");
  function onFile(event: Event) {
    const file = (event.target as HTMLInputElement).files?.[0];
    if (!file) return;
    if (!["image/png", "image/jpeg", "image/webp"].includes(file.type)) {
      error = t("Eu aceito foto em PNG, JPEG ou WebP.");
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const scale = Math.min(1, 720 / Math.max(img.width, img.height));
        const canvas = document.createElement("canvas");
        canvas.width = Math.round(img.width * scale);
        canvas.height = Math.round(img.height * scale);
        canvas
          .getContext("2d")
          ?.drawImage(img, 0, 0, canvas.width, canvas.height);
        value = canvas.toDataURL("image/jpeg", 0.82);
        error = "";
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  }
</script>

<div class="photo-field">
  {#if value}
    <img src={value} alt={label} />
  {:else}
    <div class="photo-empty" aria-hidden="true">
      <svg width="20" height="20" viewBox="0 0 24 24" fill="none">
        <rect
          x="3"
          y="6"
          width="18"
          height="14"
          rx="2"
          stroke="currentColor"
          stroke-width="1.6"
        />
        <circle
          cx="12"
          cy="13"
          r="3.2"
          stroke="currentColor"
          stroke-width="1.6"
        />
        <path
          d="M8 6l1.2-2h5.6L16 6"
          stroke="currentColor"
          stroke-width="1.6"
        />
      </svg>
    </div>
  {/if}
  <div class="photo-actions">
    <button type="button" class="btn btn-ghost" onclick={() => input.click()}>
      {value ? t("Eu troco a foto") : t("Eu escolho uma foto")}
    </button>
    {#if value}
      <button type="button" class="btn btn-ghost" onclick={() => (value = "")}>
        {t("Eu removo")}
      </button>
    {/if}
    {#if error}<span class="error">{error}</span>{/if}
  </div>
  <input
    bind:this={input}
    type="file"
    accept="image/png,image/jpeg,image/webp"
    class="hidden-file"
    aria-label={label}
    onchange={onFile}
  />
</div>

<style>
  .photo-field {
    display: flex;
    align-items: center;
    gap: 12px;
  }
  .photo-field img,
  .photo-empty {
    width: 72px;
    height: 54px;
    object-fit: cover;
    border-radius: 6px;
    border: 1px solid var(--border);
    flex: none;
  }
  .photo-empty {
    display: grid;
    place-items: center;
    color: var(--muted);
    background: var(--bg);
  }
  .photo-actions {
    display: flex;
    flex-wrap: wrap;
    gap: 6px;
    align-items: center;
  }
  .hidden-file {
    position: absolute;
    width: 1px;
    height: 1px;
    opacity: 0;
    pointer-events: none;
  }
  .error {
    color: var(--err);
    font-size: 12px;
  }
</style>
