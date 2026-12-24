<script lang="ts">
  import { ChevronDown, X } from "lucide-svelte";
  import { untrack } from "svelte";
  import { modalLayer } from "../layers";
  import {
    cepError,
    documentError,
    formatCep,
    formatDocument,
    formatPhone,
    formatTime,
    isValidDate,
    parseMoneyStrict,
    parsePercent,
    percentError,
    phoneError,
    timeError,
  } from "../masks";
  import type { Field, Row } from "../types";
  import { moneyInput } from "../ui";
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
    onchange,
    depth = 0,
    inactive = false,
  }: {
    title: string;
    fields: Field[] | (() => Field[]);
    initial: Row;
    submitLabel?: string;
    t: (s: string) => string;
    onclose: () => void;
    onsubmit: (
      values: Record<string, string | number>,
    ) => Promise<void | string>;
    onchange?: (
      key: string,
      value: string,
      set: (key: string, value: string) => void,
    ) => void;
    depth?: number;
    inactive?: boolean;
  } = $props();

  const initialFields = untrack(() =>
    typeof fields === "function" ? fields() : fields,
  );
  const values = $state<Record<string, string>>(
    Object.fromEntries(
      initialFields.map((field) => {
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
  let fieldErrors = $state<Record<string, string>>({});
  let openGroups = $state<Record<string, boolean>>({});

  const list = $derived(typeof fields === "function" ? fields() : fields);
  const primary = $derived(list.filter((field) => !field.group));
  const groups = $derived.by(() => {
    const names: string[] = [];
    const byName: Record<string, Field[]> = {};
    for (const field of list) {
      if (!field.group) continue;
      if (!byName[field.group]) {
        byName[field.group] = [];
        names.push(field.group);
      }
      byName[field.group].push(field);
    }
    return names.map((name) => ({ name, items: byName[name] }));
  });

  function clearState(key: string) {
    if (invalid[key]) invalid[key] = false;
    if (fieldErrors[key]) fieldErrors[key] = "";
  }

  function setFromChange(key: string, value: string) {
    values[key] = value;
    clearState(key);
  }

  function formatted(field: Field, raw: string): string {
    if (field.mask === "phone") return formatPhone(raw);
    if (field.mask === "document") return formatDocument(raw);
    if (field.mask === "cep") return formatCep(raw);
    if (field.mask === "time") return formatTime(raw);
    return raw;
  }

  function handleInput(field: Field, event: Event) {
    const target = event.currentTarget as HTMLInputElement;
    const raw = field.mask ? formatted(field, target.value) : target.value;
    if (field.mask && target.value !== raw) target.value = raw;
    values[field.key] = raw;
    clearState(field.key);
  }

  function handleBlur(field: Field) {
    const raw = values[field.key] ?? "";
    if (field.type === "money" && raw.trim()) {
      const cents = parseMoneyStrict(raw);
      if (cents !== null) values[field.key] = moneyInput(cents);
    }
    if (field.type === "percent" && raw.trim()) {
      const parsed = parsePercent(raw);
      if (parsed !== null) values[field.key] = String(parsed).replace(".", ",");
    }
    const message = validateField(field, values[field.key] ?? "", values);
    if (message) fieldErrors[field.key] = message;
    else if (fieldErrors[field.key]) fieldErrors[field.key] = "";
  }

  function handleChange(field: Field, value: string) {
    values[field.key] = value;
    clearState(field.key);
    const message =
      value || field.required ? validateField(field, value, values) : "";
    if (message) fieldErrors[field.key] = message;
    onchange?.(field.key, value, setFromChange);
  }

  function validateField(
    field: Field,
    value: string,
    all: Record<string, string>,
  ): string {
    const raw = value ?? "";
    if (field.required && !raw.trim())
      return `${t("Informe")} ${t(field.label)}.`;
    let message = "";
    if (field.mask === "phone") message = phoneError(raw);
    else if (field.mask === "document") message = documentError(raw);
    else if (field.mask === "cep") message = cepError(raw);
    else if (field.mask === "time") message = timeError(raw);
    if (message) return t(message);
    if (field.type === "date" && raw.trim()) {
      if (!isValidDate(raw.trim())) return t("Data inválida.");
    }
    if (field.type === "money" && raw.trim()) {
      const cents = parseMoneyStrict(raw);
      if (cents === null) return t("Valor inválido.");
      if ((field.min ?? 0) >= 0 && cents < 0)
        return t("O valor não pode ser negativo.");
      if (field.min !== undefined && cents < field.min)
        return t("Valor abaixo do mínimo.");
      if (field.max !== undefined && cents > field.max)
        return t("Valor acima do máximo.");
    }
    if (field.type === "percent" && raw.trim()) {
      const err = percentError(raw, field.min ?? 0, field.max ?? 100);
      if (err) {
        const message = t(err);
        return err === "Percentual fora do intervalo."
          ? `${message} (${field.min ?? 0}%–${field.max ?? 100}%)`
          : message;
      }
    }
    if (field.type === "int" && raw.trim()) {
      const parsed = Number(raw);
      if (!Number.isInteger(parsed)) return t("Informe um número inteiro.");
      if (field.min !== undefined && parsed < field.min)
        return `${t("Valor mínimo")}: ${field.min}.`;
      if (field.max !== undefined && parsed > field.max)
        return `${t("Valor máximo")}: ${field.max}.`;
    }
    if (field.validate) {
      const custom = field.validate(raw, all);
      if (custom) return t(custom);
    }
    return "";
  }

  async function submit(event: Event) {
    event.preventDefault();
    if (busy) return;
    error = "";
    const current = list;
    const problems: { field: Field; message: string }[] = [];
    for (const field of current) {
      const message = validateField(field, values[field.key] ?? "", values);
      if (message) problems.push({ field, message });
    }
    for (const { field, message } of problems) {
      invalid[field.key] = true;
      fieldErrors[field.key] = message;
      if (field.group) openGroups[field.group] = true;
    }
    if (problems.length) {
      error = problems[0].message;
      return;
    }
    busy = true;
    try {
      const payload: Record<string, string | number> = {};
      for (const field of current) {
        const raw = values[field.key] ?? "";
        if (field.type === "money") {
          payload[field.key] = parseMoneyStrict(raw) ?? 0;
        } else if (field.type === "percent") {
          payload[field.key] = Math.round((parsePercent(raw) ?? 0) * 100);
        } else if (field.type === "int") {
          payload[field.key] = Number.parseInt(raw || "0", 10) || 0;
        } else {
          payload[field.key] = raw.trim();
        }
      }
      await onsubmit(payload);
    } catch (err) {
      error =
        err instanceof Error ? err.message : t("Algo falhou aqui dentro.");
    } finally {
      busy = false;
    }
  }

  function requestClose() {
    if (!busy) onclose();
  }

  const fieldWide = (field: Field) =>
    field.type === "textarea" || field.type === "photo";
</script>

{#snippet control(field: Field)}
  <label class:wide={fieldWide(field)}>
    <span>{t(field.label)}{field.required ? " *" : ""}</span>
    {#if field.type === "select"}
      <Select
        value={values[field.key]}
        options={(field.options ?? []).map((o) => ({
          value: o.value,
          label: t(o.label),
        }))}
        label={t(field.label)}
        placeholder={field.placeholder ?? t("Selecionar…")}
        invalid={!!invalid[field.key]}
        create={field.create
          ? {
              label: t(field.create.label),
              run: () => field.create!.run(),
            }
          : undefined}
        onchange={(value) => handleChange(field, value)}
      />
    {:else if field.type === "date"}
      <DateField
        bind:value={values[field.key]}
        label={t(field.label)}
        invalid={!!invalid[field.key]}
        onchange={(value) => {
          values[field.key] = value;
          clearState(field.key);
        }}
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
        value={values[field.key]}
        oninput={(event) => handleInput(field, event)}
      ></textarea>
    {:else if field.type === "money"}
      <input
        class="input num"
        inputmode="decimal"
        aria-invalid={invalid[field.key] ? "true" : undefined}
        value={values[field.key]}
        oninput={(event) => handleInput(field, event)}
        onblur={() => handleBlur(field)}
      />
    {:else if field.type === "int" || field.type === "percent"}
      <input
        class="input num"
        inputmode="decimal"
        aria-invalid={invalid[field.key] ? "true" : undefined}
        value={values[field.key]}
        oninput={(event) => handleInput(field, event)}
        onblur={() => handleBlur(field)}
      />
    {:else}
      <input
        class="input"
        aria-invalid={invalid[field.key] ? "true" : undefined}
        placeholder={field.placeholder ? t(field.placeholder) : undefined}
        value={values[field.key]}
        oninput={(event) => handleInput(field, event)}
        onblur={() => handleBlur(field)}
      />
    {/if}
    {#if fieldErrors[field.key]}
      <small class="field-error" role="alert">{fieldErrors[field.key]}</small>
    {:else if field.hint}
      <small>{t(field.hint)}</small>
    {/if}
  </label>
{/snippet}

<div
  class="overlay"
  role="presentation"
  style:z-index={90 + depth * 10}
  inert={inactive}
  onclick={(event) => event.target === event.currentTarget && requestClose()}
>
  <div
    class="modal"
    role="dialog"
    aria-modal="true"
    aria-label={title}
    tabindex="-1"
    use:modalLayer={requestClose}
  >
    <div class="modal-head">
      <h2>{title}</h2>
      <button
        type="button"
        class="icon-btn"
        aria-label={t("Fechar")}
        disabled={busy}
        onclick={requestClose}><X size={16} aria-hidden="true" /></button
      >
    </div>
    <form class="modal-form" onsubmit={submit} novalidate>
      <div class="modal-body">
        <div class="form-grid">
          {#each primary as field (field.key)}
            {@render control(field)}
          {/each}
        </div>
        {#each groups as group (group.name)}
          <div class="group" class:open={!!openGroups[group.name]}>
            <button
              type="button"
              class="group-toggle"
              aria-expanded={!!openGroups[group.name]}
              onclick={() => (openGroups[group.name] = !openGroups[group.name])}
            >
              <span>{t(group.name)}</span>
              <ChevronDown size={15} aria-hidden="true" />
            </button>
            <div class="group-body">
              <div class="group-inner" inert={!openGroups[group.name]}>
                <div class="form-grid">
                  {#each group.items as field (field.key)}
                    {@render control(field)}
                  {/each}
                </div>
              </div>
            </div>
          </div>
        {/each}
        {#if error}<p class="form-error" role="alert">{error}</p>{/if}
      </div>
      <div class="modal-foot">
        <button
          type="button"
          class="btn btn-ghost"
          disabled={busy}
          onclick={requestClose}
        >
          {t("Voltar")}
        </button>
        <button
          type="submit"
          class="btn btn-primary"
          disabled={busy}
          aria-busy={busy}
        >
          {busy ? t("Salvando…") : (submitLabel ?? t("Salvar"))}
        </button>
      </div>
    </form>
  </div>
</div>

<style>
  .modal-form {
    display: flex;
    flex-direction: column;
    min-height: 0;
    flex: 1;
  }
  .modal-body {
    overflow-y: auto;
    overscroll-behavior: contain;
    min-height: 0;
    padding-right: 2px;
  }
  .field-error {
    color: var(--err) !important;
    font-weight: 500;
  }
  .group {
    margin-top: 14px;
    border-top: 1px solid var(--border);
    padding-top: 10px;
  }
  .group-toggle {
    display: flex;
    align-items: center;
    justify-content: space-between;
    width: 100%;
    border: 0;
    background: none;
    padding: 4px 0;
    color: var(--muted);
    font-weight: 600;
    font-size: 12px;
    letter-spacing: 0.02em;
    text-transform: uppercase;
    cursor: pointer;
  }
  .group-toggle:hover {
    color: var(--text);
  }
  .group-toggle :global(svg) {
    transition: transform 160ms var(--ease-natural);
  }
  .group.open .group-toggle :global(svg) {
    transform: rotate(180deg);
  }
  .group-body {
    display: grid;
    grid-template-rows: 0fr;
    opacity: 0;
    transition:
      grid-template-rows 220ms var(--ease-natural),
      opacity 160ms var(--ease-natural);
  }
  .group.open .group-body {
    grid-template-rows: 1fr;
    opacity: 1;
  }
  .group-inner {
    overflow: hidden;
    min-height: 0;
  }
  .group.open .group-inner {
    padding-top: 8px;
  }
</style>
