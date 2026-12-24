<script lang="ts">
  import type { Row } from "./types";
  import { modalLayer } from "./layers";
  import { parseMoneyStrict } from "./masks";
  import { money } from "./ui";
  import Select from "./ui/Select.svelte";

  export interface CheckoutState {
    title: string;
    maxCents: number;
    submit: (
      provider: string,
      amountCents: number,
      installments: number,
    ) => Promise<Row>;
    result: Row | null;
    provider: string;
    amount: string;
    installments: string;
    error: string;
    busy: boolean;
  }
  let {
    checkout = $bindable(),
    t,
    onsubmit,
    onclose,
  }: {
    checkout: CheckoutState;
    t: (s: string) => string;
    onsubmit: () => Promise<void>;
    onclose: () => void;
  } = $props();
  let copied = $state(false);
  let copyError = $state("");

  function requestClose() {
    if (!checkout.busy) onclose();
  }

  async function copyPix() {
    try {
      await navigator.clipboard.writeText(
        String(checkout.result?.pixCode ?? ""),
      );
      copied = true;
      copyError = "";
    } catch {
      copied = false;
      copyError = t("Não foi possível copiar; selecione o código e copie.");
    }
  }

  async function submit(event: Event) {
    event.preventDefault();
    if (checkout.busy) return;
    const cents = parseMoneyStrict(checkout.amount);
    if (cents === null || cents < 100 || cents > checkout.maxCents) {
      checkout.error = `${t("Informe um valor entre R$ 1,00 e")} ${money(checkout.maxCents)}.`;
      return;
    }
    const installments = Number(checkout.installments);
    if (
      !Number.isInteger(installments) ||
      installments < 1 ||
      installments > 12
    ) {
      checkout.error = t("Escolha de 1 a 12 parcelas.");
      return;
    }
    checkout.error = "";
    await onsubmit();
  }
</script>

<div
  class="overlay checkout-overlay"
  role="presentation"
  onclick={(event) => event.target === event.currentTarget && requestClose()}
>
  <div
    class="modal confirm"
    role="dialog"
    aria-modal="true"
    aria-label={checkout.title}
    tabindex="-1"
    use:modalLayer={requestClose}
  >
    <div class="modal-head">
      <h2>{checkout.title}</h2>
      <button
        type="button"
        class="icon-btn"
        aria-label={t("Fechar")}
        disabled={checkout.busy}
        onclick={requestClose}>×</button
      >
    </div>
    {#if checkout.result}
      <div class="modal-body">
        {#if checkout.result.pixCode}
          <p>{t("Copiar o Pix copia-e-cola e pagar no banco:")}</p>
          <textarea
            class="input"
            rows="4"
            readonly
            value={String(checkout.result.pixCode)}
          ></textarea>
          {#if copied}
            <p class="ok-copy" role="status">{t("Código copiado.")}</p>
          {/if}
          {#if copyError}
            <p class="form-error" role="alert">{copyError}</p>
          {/if}
          <div class="modal-foot">
            <button type="button" class="btn" onclick={copyPix}
              >{copied ? t("Copiado") : t("Copiar o código")}</button
            >
            <button type="button" class="btn btn-primary" onclick={onclose}
              >{t("Fechar")}</button
            >
          </div>
        {:else if checkout.result.checkoutUrl}
          <p>{t("Concluir o pagamento no provedor:")}</p>
          <div class="modal-foot">
            <a
              class="btn btn-primary"
              href={String(checkout.result.checkoutUrl)}
              target="_blank"
              rel="noreferrer">{t("Abrir o pagamento")}</a
            >
            <button type="button" class="btn" onclick={onclose}
              >{t("Fechar")}</button
            >
          </div>
        {:else}
          <p class="form-error" role="alert">
            {t(
              "A cobrança foi criada, mas o provedor não devolveu link nem código Pix.",
            )}
          </p>
          <div class="modal-foot">
            <button type="button" class="btn" onclick={onclose}
              >{t("Fechar")}</button
            >
          </div>
        {/if}
      </div>
    {:else}
      <form class="checkout-form" onsubmit={submit} novalidate>
        <div class="modal-body">
          <div class="form-grid">
            <label
              ><span>{t("Forma de pagamento")}</span>
              <Select
                bind:value={checkout.provider}
                options={[
                  { value: "pix", label: "Pix" },
                  { value: "stripe", label: "Stripe" },
                  { value: "mercadopago", label: "Mercado Pago" },
                ]}
                label={t("Forma de pagamento")}
              />
            </label>
            <label
              ><span>{t("Valor agora (R$)")}</span>
              <input
                class="input num"
                inputmode="decimal"
                value={checkout.amount}
                oninput={(event) =>
                  (checkout.amount = (
                    event.currentTarget as HTMLInputElement
                  ).value)}
                onblur={() => {
                  const cents = parseMoneyStrict(checkout.amount);
                  if (cents !== null && cents > 0)
                    checkout.amount = (cents / 100).toLocaleString("pt-BR", {
                      minimumFractionDigits: 2,
                      maximumFractionDigits: 2,
                    });
                }}
              />
              <small
                >{t("Pagamento parcial agora, até")}
                {money(checkout.maxCents)}.</small
              >
            </label>
            <label
              ><span>{t("Parcelas")}</span>
              <Select
                bind:value={checkout.installments}
                options={Array.from({ length: 12 }, (_, i) => ({
                  value: String(i + 1),
                  label: `${i + 1}x`,
                }))}
                label={t("Parcelas")}
              />
            </label>
          </div>
          {#if checkout.error}<p class="form-error" role="alert">
              {checkout.error}
            </p>{/if}
        </div>
        <div class="modal-foot">
          <button
            type="button"
            class="btn btn-ghost"
            disabled={checkout.busy}
            onclick={requestClose}>{t("Voltar")}</button
          >
          <button
            type="submit"
            class="btn btn-primary"
            disabled={checkout.busy}
            aria-busy={checkout.busy}
          >
            {checkout.busy ? t("Um momento…") : t("Gerar cobrança")}
          </button>
        </div>
      </form>
    {/if}
  </div>
</div>

<style>
  .checkout-overlay {
    z-index: 100;
  }
  .confirm {
    width: min(520px, 100%);
  }
  .confirm h2 {
    font-size: 16px;
  }
  .checkout-form {
    display: flex;
    flex-direction: column;
    min-height: 0;
    flex: 1;
  }
  .ok-copy {
    color: var(--ok);
    margin: 8px 0 0;
  }
</style>
