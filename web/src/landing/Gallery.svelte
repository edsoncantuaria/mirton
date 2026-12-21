<script lang="ts">
  import { money } from "../ui";
  import fotoCozinha from "../assets/photos/cozinha.jpg";
  import fotoSala from "../assets/photos/apartamento-sala.jpg";
  import fotoBanheiro from "../assets/photos/banheiro.jpg";
  import { reveal } from "./reveal";

  let { t }: { t: (s: string) => string } = $props();
  const ROWS = [
    {
      code: "AP-101",
      title: "Apartamento 2 quartos",
      tenant: "Marina Alves",
      rent: 320000,
      tone: "ok",
      state: "Pago",
    },
    {
      code: "CS-212",
      title: "Casa com quintal",
      tenant: "Rafael Souza",
      rent: 450000,
      tone: "ok",
      state: "Pago",
    },
    {
      code: "SL-310",
      title: "Sala comercial",
      tenant: "Atelier Norte",
      rent: 280000,
      tone: "warn",
      state: "Parcial",
    },
    {
      code: "AP-204",
      title: "Studio mobiliado",
      tenant: "Camila Torres",
      rent: 190000,
      tone: "err",
      state: "Atrasado",
    },
  ];
  const ITEMS = [
    {
      room: "Cozinha",
      item: "Fogão",
      tone: "ok",
      state: "Bom",
      photo: fotoCozinha,
    },
    {
      room: "Sala",
      item: "Piso",
      tone: "warn",
      state: "Desgastado",
      photo: fotoSala,
    },
    {
      room: "Banheiro",
      item: "Box",
      tone: "err",
      state: "Danificado",
      photo: fotoBanheiro,
    },
  ];
  const GROSS = 320000;
  const FEE = Math.round((GROSS * 1000) / 10000);
</script>

<section class="gallery" aria-label={t("Telas do sistema")}>
  <figure class="a" use:reveal>
    <div class="art">
      <table>
        <thead>
          <tr>
            <th>{t("Imóvel")}</th><th>{t("Inquilino")}</th>
            <th class="num">{t("Aluguel")}</th><th>{t("Estado")}</th>
          </tr>
        </thead>
        <tbody>
          {#each ROWS as row (row.code)}
            <tr>
              <td>{row.code} · {t(row.title)}</td><td>{row.tenant}</td>
              <td class="num">{money(row.rent)}</td>
              <td
                ><span class="st"
                  ><i class="dot {row.tone}"></i>{t(row.state)}</span
                ></td
              >
            </tr>
          {/each}
        </tbody>
      </table>
    </div>
    <figcaption>
      <b>Nº 01</b>
      {t("Carteira")} <span class="muted">{t("Dados de demonstração")}</span>
    </figcaption>
  </figure>
  <figure class="b" use:reveal>
    <div class="art">
      {#each ITEMS as it (it.item)}
        <div class="item">
          <img class="swatch" src={it.photo} alt="" loading="lazy" />
          <span><b>{t(it.room)}</b><small>{t(it.item)}</small></span>
          <span class="st"><i class="dot {it.tone}"></i>{t(it.state)}</span>
        </div>
      {/each}
    </div>
    <figcaption>
      <b>Nº 02</b>
      {t("Vistoria")} <span class="muted">{t("com itens e fotos")}</span>
    </figcaption>
  </figure>
  <figure class="c" use:reveal>
    <div class="art stmt">
      <p class="who">Helena Prado · AP-101</p>
      <div><span>{t("Recebido")}</span><b>{money(GROSS)}</b></div>
      <div>
        <span>{t("Taxa de administração")} 10%</span><b>− {money(FEE)}</b>
      </div>
      <div class="net">
        <span>{t("Repasse ao proprietário")}</span><b>{money(GROSS - FEE)}</b>
      </div>
    </div>
    <figcaption>
      <b>Nº 03</b>
      {t("Repasse")}
      <span class="muted">{t("quitado na chave Pix do dono")}</span>
    </figcaption>
  </figure>
</section>

<style>
  .gallery {
    display: grid;
    grid-template-columns: repeat(12, minmax(0, 1fr));
    gap: 56px 32px;
    padding: 96px 0 24px;
    align-items: start;
  }
  figure {
    margin: 0;
    transition:
      opacity 600ms cubic-bezier(0.22, 1, 0.36, 1),
      transform 600ms cubic-bezier(0.22, 1, 0.36, 1);
  }
  .a {
    grid-column: 1 / span 8;
  }
  .b {
    grid-column: 9 / span 4;
    margin-top: 72px;
  }
  .c {
    grid-column: 4 / span 6;
  }
  .art {
    border: 1px solid var(--border);
    background: var(--surface);
    box-shadow: 0 0 0 8px var(--surface-alt);
    padding: 14px 16px;
    overflow-x: auto;
  }
  table {
    width: 100%;
    border-collapse: collapse;
    min-width: 520px;
  }
  th {
    font-size: 12px;
  }
  figcaption {
    display: flex;
    gap: 10px;
    align-items: baseline;
    margin-top: 22px;
    font-size: 13px;
  }
  figcaption b {
    font-variant-numeric: tabular-nums;
    color: var(--accent);
  }
  .st {
    display: inline-flex;
    align-items: center;
    gap: 8px;
  }
  .item {
    display: grid;
    grid-template-columns: 38px 1fr auto;
    gap: 12px;
    align-items: center;
    padding: 10px 0;
    border-bottom: 1px solid var(--border-subtle);
  }
  .item:last-child {
    border-bottom: 0;
  }
  .item small {
    display: block;
    color: var(--muted);
  }
  .swatch {
    width: 38px;
    height: 30px;
    object-fit: cover;
    border: 1px solid var(--border);
    display: block;
  }
  .stmt div {
    display: flex;
    justify-content: space-between;
    gap: 12px;
    padding: 11px 0;
    border-bottom: 1px solid var(--border-subtle);
    font-variant-numeric: tabular-nums;
  }
  .stmt .who {
    margin: 0 0 4px;
    font-weight: 600;
  }
  .stmt .net {
    border-bottom: 0;
    font-family: var(--font-display);
    font-size: 24px;
    letter-spacing: -0.02em;
  }
  @media (max-width: 860px) {
    .gallery {
      grid-template-columns: 1fr;
      gap: 40px;
      padding-top: 64px;
    }
    .a,
    .b,
    .c {
      grid-column: 1;
      margin-top: 0;
    }
  }
</style>
