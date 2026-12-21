<script lang="ts">
  import { ArrowRight } from "lucide-svelte";
  import { moneyInput, money, parseMoney } from "../ui";
  import {
    INSTALLMENTS,
    ADMIN_FEE_BP,
    READJUST_BP,
    CONDO_CENTS,
    IPTU_CENTS,
    walk,
  } from "./proof";
  import { reveal } from "./reveal";

  let { t }: { t: (s: string) => string } = $props();
  const STEPS = ["Imóvel", "Contrato", "Aluguel", "Repasse"];
  let step = $state(0);
  let text = $state(moneyInput(320000));
  const proof = $derived(walk(parseMoney(text)));
  const pct = (bp: number) =>
    (bp / 100).toLocaleString("pt-BR", { minimumFractionDigits: 2 });
</script>

<section class="proof" id="prova" aria-label={t("Prova de carteira")}>
  <div class="intro">
    <h2>{t("Prova de carteira")}</h2>
    <p class="muted">
      {t(
        "Um valor de aluguel percorre o imóvel, o contrato, a cobrança e o repasse com a mesma regra do sistema.",
      )}
    </p>
    <label class="field">
      <span>{t("Aluguel do imóvel (R$)")}</span>
      <input class="input" inputmode="decimal" bind:value={text} />
    </label>
    <small class="muted">{t("Dados de demonstração")}</small>
  </div>
  <div class="plate" use:reveal>
    <div class="steps" role="tablist" aria-label={t("Etapas do percurso")}>
      {#each STEPS as name, i (name)}
        <button
          role="tab"
          aria-selected={step === i}
          class:on={step === i}
          onclick={() => (step = i)}
          ><span class="num">0{i + 1}</span>{t(name)}</button
        >
      {/each}
    </div>
    <dl class="lines">
      {#if step === 0}
        <div>
          <dt>{t("Aluguel")}</dt>
          <dd>{money(proof.rent)}</dd>
        </div>
        <div>
          <dt>{t("Condomínio")}</dt>
          <dd>{money(CONDO_CENTS)}</dd>
        </div>
        <div>
          <dt>IPTU</dt>
          <dd>{money(IPTU_CENTS)}</dd>
        </div>
        <div class="total">
          <dt>{t("Total mensal")}</dt>
          <dd>{money(proof.monthly)}</dd>
        </div>
      {:else if step === 1}
        <div>
          <dt>{t("Aluguel atual")}</dt>
          <dd>{money(proof.rent)}</dd>
        </div>
        <div>
          <dt>{t("Reajuste IGP-M")} +{pct(READJUST_BP)}%</dt>
          <dd>{money(proof.newRent - proof.rent)}</dd>
        </div>
        <div class="total">
          <dt>{t("Novo aluguel")}</dt>
          <dd>{money(proof.newRent)}</dd>
        </div>
      {:else if step === 2}
        <div>
          <dt>{t("Cobrança do mês")}</dt>
          <dd>{money(proof.charge)}</dd>
        </div>
        {#each proof.parts as part, i (i)}
          <div>
            <dt>{t("Parcela")} {i + 1}/{INSTALLMENTS}</dt>
            <dd>{money(part)}</dd>
          </div>
        {/each}
        <div class="total">
          <dt>{t("Recebido até aqui")}</dt>
          <dd>{money(proof.received)}</dd>
        </div>
      {:else}
        <div>
          <dt>{t("Recebido")}</dt>
          <dd>{money(Math.min(proof.received, proof.newRent))}</dd>
        </div>
        <div>
          <dt>{t("Taxa de administração")} {pct(ADMIN_FEE_BP)}%</dt>
          <dd>− {money(proof.fee)}</dd>
        </div>
        <div class="total">
          <dt>{t("Repasse ao proprietário")}</dt>
          <dd>{money(proof.payout)}</dd>
        </div>
      {/if}
    </dl>
    {#if step < 3}
      <button class="btn-text next" onclick={() => (step += 1)}
        >{t("Próxima etapa")}<ArrowRight size={14} aria-hidden="true" /></button
      >
    {/if}
  </div>
</section>

<style>
  .proof {
    display: grid;
    grid-template-columns: minmax(0, 5fr) minmax(0, 7fr);
    gap: 56px;
    padding: 96px 0 24px;
    align-items: start;
  }
  h2 {
    font-weight: 300;
    font-size: clamp(30px, 4vw, 52px);
    letter-spacing: -0.035em;
    line-height: 1.05;
  }
  .intro p {
    margin: 14px 0 22px;
    max-width: 44ch;
  }
  .field {
    display: block;
    max-width: 260px;
  }
  .field .input {
    font-variant-numeric: tabular-nums;
    font-size: 16px;
    min-height: 42px;
  }
  small {
    display: block;
    margin-top: 10px;
  }
  .plate {
    border: 1px solid var(--border);
    background: var(--surface);
    box-shadow: 0 0 0 8px var(--surface-alt);
    padding: 0 0 18px;
  }
  .steps {
    display: grid;
    grid-template-columns: repeat(4, 1fr);
    border-bottom: 1px solid var(--border);
  }
  .steps button {
    border: 0;
    border-right: 1px solid var(--border);
    background: none;
    padding: 14px 10px;
    cursor: pointer;
    color: var(--muted);
    font-weight: 500;
    display: grid;
    gap: 2px;
    text-align: left;
    transition:
      color 140ms ease,
      background-color 140ms ease;
    border-bottom: 2px solid transparent;
  }
  .steps button:last-child {
    border-right: 0;
  }
  .steps button:hover {
    color: var(--text);
  }
  .steps button.on {
    color: var(--text);
    border-bottom-color: var(--accent);
    background: var(--surface-alt);
  }
  .steps .num {
    font-size: 11px;
    font-variant-numeric: tabular-nums;
    color: var(--accent);
  }
  .lines {
    margin: 0;
    padding: 8px 20px 0;
    min-height: 196px;
  }
  .lines div {
    display: flex;
    justify-content: space-between;
    gap: 12px;
    padding: 12px 0;
    border-bottom: 1px solid var(--border-subtle);
    font-variant-numeric: tabular-nums;
  }
  .lines dt {
    color: var(--muted);
  }
  .lines dd {
    margin: 0;
    font-weight: 500;
  }
  .lines .total {
    border-bottom: 0;
    font-size: 22px;
    font-family: var(--font-display);
    letter-spacing: -0.02em;
  }
  .lines .total dt {
    color: var(--text);
  }
  .next {
    margin: 4px 20px 0;
  }
  @media (max-width: 860px) {
    .proof {
      grid-template-columns: 1fr;
      gap: 32px;
      padding-top: 64px;
    }
    .steps button {
      padding: 10px 6px;
      font-size: 12px;
    }
  }
</style>
