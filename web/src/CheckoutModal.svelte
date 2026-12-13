<script lang="ts">
  import type { Row } from "./types";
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
</script>

<div class="overlay" role="presentation" onclick={onclose}>
  <div
    class="modal confirm"
    role="dialog"
    aria-modal="true"
    aria-label={checkout.title}
    onclick={(e) => e.stopPropagation()}
    onkeydown={(e) => e.key === "Escape" && onclose()}
    tabindex="-1"
  >
    <div class="modal-head">
      <h2>{checkout.title}</h2>
      <button class="icon-btn" aria-label={t("Fechar")} onclick={onclose}
        >×</button
      >
    </div>
    {#if checkout.result}
      {#if checkout.result.pixCode}
        <p>{t("Eu copio o Pix copia-e-cola e pago no meu banco:")}</p>
        <textarea
          class="input"
          rows="4"
          readonly
          value={String(checkout.result.pixCode)}
        ></textarea>
        <div class="modal-foot">
          <button
            class="btn"
            onclick={() =>
              navigator.clipboard.writeText(
                String(checkout?.result?.pixCode ?? ""),
              )}>{t("Eu copio o código")}</button
          >
          <button class="btn btn-primary" onclick={onclose}
            >{t("Eu fecho")}</button
          >
        </div>
      {:else if checkout.result.checkoutUrl}
        <p>{t("Eu concluo o pagamento no provedor:")}</p>
        <div class="modal-foot">
          <a
            class="btn btn-primary"
            href={String(checkout.result.checkoutUrl)}
            target="_blank"
            rel="noreferrer">{t("Eu abro o pagamento")}</a
          >
          <button class="btn" onclick={onclose}>{t("Eu fecho")}</button>
        </div>
      {/if}
    {:else}
      <div class="form-grid">
        <label
          ><span>{t("Como eu pago")}</span>
          <Select
            bind:value={checkout.provider}
            options={[
              { value: "pix", label: "Pix" },
              { value: "stripe", label: "Stripe" },
              { value: "mercadopago", label: "Mercado Pago" },
            ]}
            label={t("Como eu pago")}
          />
        </label>
        <label
          ><span>{t("Valor agora (R$)")}</span>
          <input
            class="input num"
            inputmode="decimal"
            bind:value={checkout.amount}
          />
          <small
            >{t("Eu posso pagar uma parte agora, até")}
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
      <div class="modal-foot">
        <button class="btn btn-ghost" onclick={onclose}>{t("Eu volto")}</button>
        <button
          class="btn btn-primary"
          disabled={checkout.busy}
          onclick={onsubmit}
        >
          {checkout.busy ? t("Um momento…") : t("Eu gero a cobrança")}
        </button>
      </div>
    {/if}
  </div>
</div>

<style>
  .confirm {
    width: min(520px, 100%);
  }
  .confirm h2 {
    font-size: 16px;
  }
</style>
