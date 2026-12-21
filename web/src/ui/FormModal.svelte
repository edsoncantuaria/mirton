<script lang="ts">
  import { X } from "lucide-svelte";
  import type { Field } from "../types";
  import { moneyInput, parseMoney } from "../ui";
  import DateField from "./DateField.svelte";
  import PhotoField from "./PhotoField.svelte";
  import Select from "./Select.svelte";

  let {
    title,
    fields,
    initial,
    submitLabel,
    t,
    onclose,
    onsubmit,
  }: {
    title: string;
    fields: Field[];
    initial: Record<string, string | number | null>;
    submitLabel: string;
    t: (s: string) => string;
    onclose: () => void;
    onsubmit: (values: Record<string, string | number>) => Promise<void>;
  } = $props();

  // svelte-ignore state_referenced_locally
  const values = $state<Record<string, string>>(
    Object.fromEntries(
      fields.map((field) => {
        const raw = initial[field.key];
        if (field.type === "money") return [field.key, moneyInput(raw)];
        if (field.type === "percent")
          return [field.key, String(Number(raw ?? 0) / 100).replace(".", ",")];
        return [
          field.key,
          raw === null || raw === undefined ? "" : String(raw),
        ];
      }),
    ),
  );
  let busy = $state(false);
  let error = $state("");
  let invalid = $state<Record<string, boolean>>({});
  // Campo obrigatório vazio ganha borda de erro; editar o campo limpa a marca
  const snapshot: Record<string, string> = { ...values };
  $effect(() => {
    for (const key of Object.keys(values)) {
      if (values[key] !== snapshot[key]) {
        snapshot[key] = values[key];
        invalid[key] = false;
      }
    }
  });

  async function submit(event: Event) {
    event.preventDefault();
    busy = true;
    error = "";
    try {
      const payload: Record<string, string | number> = {};
      const missing = fields.filter(
        (field) => field.required && !(values[field.key] ?? "").trim(),
      );
      for (const field of missing) invalid[field.key] = true;
      if (missing.length)
        throw new Error(`${t("Informe")} ${t(missing[0].label)}.`);
      for (const field of fields) {
        const raw = values[field.key] ?? "";
        if (field.type === "money") payload[field.key] = parseMoney(raw);
        else if (field.type === "int")
          payload[field.key] = Number.parseInt(raw || "0", 10) || 0;
        else if (field.type === "percent")
          payload[field.key] =
            Math.round(Number(raw.replace(",", ".")) * 100) || 0;
        else payload[field.key] = raw.trim();
      }
      await onsubmit(payload);
      onclose();
    } catch (err) {
      error =
        err instanceof Error ? err.message : t("Algo falhou aqui dentro.");
    } finally {
      busy = false;
    }
  }
</script>

<div class="overlay" role="presentation" onclick={onclose}>
  <div
    class="modal"
    role="dialog"
    aria-modal="true"
    aria-label={title}
    onclick={(e) => e.stopPropagation()}
    onkeydown={(e) => e.key === "Escape" && onclose()}
    tabindex="-1"
  >
    <div class="modal-head">
      <h2>{title}</h2>
      <button
        type="button"
        class="icon-btn"
        aria-label={t("Fechar")}
        onclick={onclose}><X size={16} aria-hidden="true" /></button
      >
    </div>
    <form onsubmit={submit}>
      <div class="form-grid">
        {#each fields as field (field.key)}
          <label
            class:wide={field.type === "textarea" || field.type === "photo"}
          >
            <span>{t(field.label)}{field.required ? " *" : ""}</span>
            {#if field.type === "select"}
              <Select
                bind:value={values[field.key]}
                options={(field.options ?? []).map((o) => ({
                  value: o.value,
                  label: t(o.label),
                }))}
                label={t(field.label)}
                invalid={!!invalid[field.key]}
              />
            {:else if field.type === "date"}
              <DateField
                bind:value={values[field.key]}
                label={t(field.label)}
                invalid={!!invalid[field.key]}
              />
            {:else if field.type === "photo"}
              <PhotoField
                bind:value={values[field.key]}
                label={t(field.label)}
                invalid={!!invalid[field.key]}
                {t}
              />
            {:else if field.type === "textarea"}
              <textarea
                class="input"
                rows="3"
                aria-invalid={invalid[field.key] ? "true" : undefined}
                bind:value={values[field.key]}
              ></textarea>
            {:else if field.type === "money"}
              <input
                class="input num"
                inputmode="decimal"
                aria-invalid={invalid[field.key] ? "true" : undefined}
                bind:value={values[field.key]}
              />
            {:else if field.type === "int" || field.type === "percent"}
              <input
                class="input num"
                inputmode="decimal"
                aria-invalid={invalid[field.key] ? "true" : undefined}
                bind:value={values[field.key]}
              />
            {:else}
              <input
                class="input"
                aria-invalid={invalid[field.key] ? "true" : undefined}
                bind:value={values[field.key]}
              />
            {/if}
            {#if field.hint}<small>{t(field.hint)}</small>{/if}
          </label>
        {/each}
      </div>
      {#if error}<p class="form-error" role="alert">{error}</p>{/if}
      <div class="modal-foot">
        <button type="button" class="btn btn-ghost" onclick={onclose}>
          {t("Voltar")}
        </button>
        <button type="submit" class="btn btn-primary" disabled={busy}>
          {busy ? t("Salvando…") : submitLabel}
        </button>
      </div>
    </form>
  </div>
</div>
