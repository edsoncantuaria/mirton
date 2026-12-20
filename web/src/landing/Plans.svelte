<script lang="ts">
  import { money } from "../ui";

  let {
    t,
    onEnter,
  }: {
    t: (s: string) => string;
    onEnter: (mode: "login" | "register") => void;
  } = $props();
  const PLANS = [
    {
      name: "Essencial",
      price: 14900,
      detail: "Até 25 imóveis e 30 contratos ativos",
    },
    {
      name: "Profissional",
      price: 34900,
      detail: "Até 120 imóveis e 150 contratos ativos",
    },
    {
      name: "Carteira",
      price: 74900,
      detail: "Até 500 imóveis e 600 contratos ativos",
    },
  ];
</script>

<section class="plans" id="planos" aria-label={t("Planos")}>
  <h2>{t("Planos")}</h2>
  <p class="muted">
    {t(
      "Pagar o plano por Pix, Stripe ou Mercado Pago, em até 12 vezes e com pagamento parcial.",
    )}
  </p>
  <div class="table-wrap">
    <table>
      <thead>
        <tr
          ><th>{t("Plano")}</th><th>{t("Carteira")}</th><th class="num"
            >{t("Por mês")}</th
          ><th></th></tr
        >
      </thead>
      <tbody>
        {#each PLANS as plan (plan.name)}
          <tr>
            <td><strong>{t(plan.name)}</strong></td>
            <td>{t(plan.detail)}</td>
            <td class="num">{money(plan.price)}</td>
            <td class="num">
              <button class="btn-text" onclick={() => onEnter("register")}
                >{t("Escolher")}</button
              >
            </td>
          </tr>
        {/each}
      </tbody>
    </table>
  </div>
</section>

<style>
  .plans {
    padding: 96px 0 72px;
  }
  h2 {
    font-weight: 300;
    font-size: clamp(30px, 4vw, 52px);
    letter-spacing: -0.035em;
    line-height: 1.05;
  }
  p {
    margin: 12px 0 22px;
  }
  tbody tr {
    cursor: default;
  }
  @media (max-width: 760px) {
    .plans {
      padding-top: 64px;
    }
  }
</style>
