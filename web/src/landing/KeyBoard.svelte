<script lang="ts">
  import SplitFlap from "./SplitFlap.svelte";
  import { reveal } from "./reveal";

  let { t }: { t: (s: string) => string } = $props();
  const ROWS = [
    { n: "01", stage: "Captação", state: "Visita marcada" },
    { n: "02", stage: "Contrato", state: "Assinado" },
    { n: "03", stage: "Aluguel", state: "Parcial 2/3" },
    { n: "04", stage: "Repasse", state: "Liquidado" },
  ];
  let seen = $state(false);
</script>

<section class="board" id="percurso" aria-label={t("Quadro de chaves")}>
  <div class="board-head">
    <h2>{t("Quadro de chaves")}</h2>
    <p class="muted">
      {t(
        "Cada imóvel atravessa quatro etapas. O quadro mostra onde está cada uma.",
      )}
    </p>
  </div>
  <div class="rows" use:reveal={(v) => (seen = v)}>
    {#each ROWS as row, i (row.n)}
      <div class="row">
        <span class="n">{row.n}</span>
        <span class="stage"
          >{#key t(row.stage)}<SplitFlap
              text={t(row.stage).toUpperCase()}
              run={seen}
              delay={i * 260}
            />{/key}</span
        >
        <span class="state"
          >{#key t(row.state)}<SplitFlap
              text={t(row.state).toUpperCase()}
              run={seen}
              delay={i * 260 + 180}
            />{/key}</span
        >
      </div>
    {/each}
  </div>
  <p class="foot muted">{t("Dados de demonstração")}</p>
</section>

<style>
  .board {
    padding: 96px 0 24px;
  }
  .board-head {
    display: grid;
    grid-template-columns: minmax(0, 5fr) minmax(0, 7fr);
    gap: 24px;
    align-items: end;
    margin-bottom: 28px;
  }
  h2 {
    font-weight: 300;
    font-size: clamp(30px, 4vw, 52px);
    letter-spacing: -0.035em;
    line-height: 1.05;
  }
  .board-head p {
    margin: 0;
    max-width: 46ch;
  }
  .rows {
    display: grid;
    gap: 10px;
    padding: 22px;
    background: var(--surface-alt);
    border: 1px solid var(--border);
  }
  .row {
    display: grid;
    grid-template-columns: 40px minmax(0, 1fr) minmax(0, 1.4fr);
    align-items: center;
    gap: 16px;
    font-size: clamp(12px, 1.6vw, 22px);
  }
  .n {
    font-size: 13px;
    color: var(--muted);
    font-variant-numeric: tabular-nums;
  }
  .foot {
    margin: 10px 0 0;
    font-size: 12px;
  }
  @media (max-width: 760px) {
    .board {
      padding-top: 64px;
    }
    .board-head {
      grid-template-columns: 1fr;
    }
    .rows {
      padding: 12px;
    }
    .row {
      grid-template-columns: 1fr;
      gap: 6px;
      padding-bottom: 8px;
      border-bottom: 1px solid var(--border);
      font-size: 13px;
    }
  }
</style>
