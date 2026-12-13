<script lang="ts">
  import { onMount } from "svelte";
  import { money } from "./ui";
  import Logo from "./ui/Logo.svelte";
  import LanguagePicker from "./ui/LanguagePicker.svelte";

  let {
    t,
    locale,
    setLocale,
    onEnter,
  }: {
    t: (s: string) => string;
    locale: string;
    setLocale: (l: string) => void;
    onEnter: (mode: "login" | "register") => void;
  } = $props();

  type RoomId = "capture" | "contract" | "rent" | "payout" | "inspection";

  interface RoomSpec {
    id: RoomId;
    code: string;
    shortLabel: string;
    title: string;
    cota: string;
    keyTag: string;
    nextId: RoomId;
    nextLabel: string;
    summary: string;
  }

  const ROOMS: RoomSpec[] = [
    {
      id: "capture",
      code: "01",
      shortLabel: "Captação / Visita",
      title: "Captação e visita",
      cota: "3,40 m",
      keyTag: "AP-101 · Proposta",
      nextId: "contract",
      nextLabel: "Abrir porta: Contrato",
      summary:
        "Interessados, visitas agendadas e propostas ligadas ao imóvel até a assinatura.",
    },
    {
      id: "contract",
      code: "02",
      shortLabel: "Contrato",
      title: "Contrato e reajuste",
      cota: "4,30 m",
      keyTag: "IGP-M · Dia 10",
      nextId: "rent",
      nextLabel: "Abrir porta: Aluguel",
      summary:
        "Vigência, garantia e reajuste IGP-M ou IPCA registrado com histórico exato.",
    },
    {
      id: "rent",
      code: "03",
      shortLabel: "Aluguel",
      title: "Cobrança de aluguel",
      cota: "4,30 m",
      keyTag: "Pix · 1–12x",
      nextId: "payout",
      nextLabel: "Abrir porta: Repasse",
      summary:
        "Aluguel, condomínio e IPTU cobrados por Pix, Stripe ou Mercado Pago, inclusive parcial.",
    },
    {
      id: "payout",
      code: "04",
      shortLabel: "Repasse",
      title: "Repasse ao proprietário",
      cota: "6,40 m",
      keyTag: "Taxa 10% · Pix",
      nextId: "inspection",
      nextLabel: "Abrir porta: Vistoria",
      summary:
        "Recebido menos taxa de administração e descontos, quitado na chave Pix do dono.",
    },
    {
      id: "inspection",
      code: "05",
      shortLabel: "Vistoria / Manutenção",
      title: "Vistoria e manutenção",
      cota: "5,60 m",
      keyTag: "4 itens · 1 chamado",
      nextId: "capture",
      nextLabel: "Voltar à Captação",
      summary:
        "Vistoria por cômodo com estado e fotos, e chamados com prioridade e custo.",
    },
  ];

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

  let activeRoom = $state<RoomId>("contract");
  let readjustApplied = $state(false);
  let partialPayment = $state(false);
  let infoOpen = $state(false);
  let scrollSyncEnabled = $state(true);
  let infoWrapEl: HTMLDivElement | undefined = $state();

  const currentRoom = $derived(
    ROOMS.find((r) => r.id === activeRoom) ?? ROOMS[0],
  );
  const baseRentCents = 320000;
  const effectiveRentCents = $derived(
    readjustApplied
      ? Math.round((baseRentCents * 10450) / 10000)
      : baseRentCents,
  );
  const condoCents = 45000;
  const iptuCents = 12000;
  const totalDueCents = $derived(effectiveRentCents + condoCents + iptuCents);
  const receivedNowCents = $derived(
    partialPayment ? Math.round(totalDueCents / 2) : totalDueCents,
  );
  const remainingCents = $derived(totalDueCents - receivedNowCents);
  const adminFeeCents = $derived(
    Math.round((effectiveRentCents * 1000) / 10000),
  );
  const netPayoutCents = $derived(effectiveRentCents - adminFeeCents);

  function selectRoom(id: RoomId, fromClick = true) {
    activeRoom = id;
    if (fromClick) {
      scrollSyncEnabled = false;
      setTimeout(() => {
        scrollSyncEnabled = true;
      }, 900);
    }
  }

  function closeInfoOutside(e: MouseEvent) {
    if (infoWrapEl && !infoWrapEl.contains(e.target as Node)) infoOpen = false;
  }
  function onKey(e: KeyboardEvent) {
    if (e.key === "Escape") infoOpen = false;
  }

  onMount(() => {
    const sections = Array.from(
      document.querySelectorAll<HTMLElement>("[data-room-step]"),
    );
    if (!sections.length || typeof IntersectionObserver === "undefined") return;
    const observer = new IntersectionObserver(
      (entries) => {
        if (!scrollSyncEnabled || window.scrollY < 320) return;
        for (const entry of entries) {
          if (entry.isIntersecting) {
            const room = entry.target.getAttribute("data-room-step") as RoomId;
            if (room) activeRoom = room;
          }
        }
      },
      { rootMargin: "-25% 0px -55% 0px", threshold: 0.15 },
    );
    for (const el of sections) observer.observe(el);
    return () => observer.disconnect();
  });
</script>

<svelte:window onclick={closeInfoOutside} onkeydown={onKey} />

<div class="landing">
  <header class="top">
    <div class="brand-group">
      <div class="brand">
        <Logo size={26} variant="dark" />
        <strong>ALVRA</strong>
      </div>
      <span class="top-cota" aria-hidden="true">
        {t("Planta da carteira")} · 1:100
      </span>
    </div>
    <div class="top-actions">
      <div class="locale-dark">
        <LanguagePicker
          value={locale}
          label={t("Idioma")}
          onchange={setLocale}
        />
      </div>
      <button class="btn-outline-ivory" onclick={() => onEnter("login")}>
        {t("Entrar")}
      </button>
    </div>
  </header>

  <main>
    <section class="sheet" aria-label={t("Planta da carteira")}>
      <div class="sheet-cota-top" aria-hidden="true">
        <span>EIXO A</span>
        <span class="cota-line"></span>
        <span>12,00 m · 5 {t("cômodos")}</span>
        <span class="cota-line"></span>
        <span>EIXO E</span>
      </div>

      <div class="title-band">
        <div class="title-copy">
          <span class="eyebrow">{t("Planta baixa da locação")}</span>
          <h1>{t("Imobiliária sem planilha.")}</h1>
          <p class="support">
            {t("Da captação ao repasse, cada etapa da locação no seu cômodo.")}
          </p>
        </div>

        <div class="title-cta">
          <button
            class="btn btn-cta cta-main"
            onclick={() => onEnter("register")}
          >
            {t("Abrir carteira de imóveis")}
          </button>
          <div class="info-wrap" bind:this={infoWrapEl}>
            <button
              type="button"
              class="info-btn"
              aria-label={t("Sobre a planta da carteira")}
              aria-expanded={infoOpen}
              onclick={() => (infoOpen = !infoOpen)}
            >
              i
            </button>
            {#if infoOpen}
              <div
                class="info-pop"
                role="dialog"
                aria-label={t("Sobre a planta da carteira")}
              >
                <strong>{t("Como percorrer a planta")}</strong>
                <p>
                  {t(
                    "Selecionar um cômodo na planta ou rolar a página abre a porta da etapa e exibe o fluxo em dados de demonstração rotulados: imóvel, contrato com reajuste, cobrança Pix ou parcial, repasse com taxa e vistoria.",
                  )}
                </p>
                <p class="info-note">
                  {t(
                    "Na conta ativa não existe modo demonstração: cobranças usam Pix, Stripe ou Mercado Pago configurados no ambiente.",
                  )}
                </p>
              </div>
            {/if}
          </div>
        </div>
      </div>

      <!-- PLANTA BAIXA DESKTOP (>760px): 5 cômodos conectados com paredes marfim, cotas e portas giratórias -->
      <div
        class="floorplan-desktop"
        role="tablist"
        aria-label={t("Cômodos da carteira")}
      >
        <svg
          class="plan-svg"
          viewBox="0 0 1200 356"
          fill="none"
          aria-hidden="true"
        >
          <!-- Grade técnica sutil -->
          <defs>
            <pattern
              id="bp-grid"
              width="40"
              height="40"
              patternUnits="userSpaceOnUse"
            >
              <path
                d="M 40 0 L 0 0 0 40"
                stroke="rgba(242, 235, 217, 0.06)"
                stroke-width="1"
              />
            </pattern>
          </defs>
          <rect x="20" y="18" width="1160" height="320" fill="url(#bp-grid)" />

          <!-- Preenchimento dos cômodos -->
          <rect
            x="20"
            y="18"
            width="340"
            height="172"
            class="svg-room"
            class:active={activeRoom === "capture"}
          />
          <rect
            x="360"
            y="18"
            width="420"
            height="172"
            class="svg-room"
            class:active={activeRoom === "contract"}
          />
          <rect
            x="780"
            y="18"
            width="400"
            height="172"
            class="svg-room"
            class:active={activeRoom === "rent"}
          />
          <rect
            x="20"
            y="190"
            width="620"
            height="148"
            class="svg-room"
            class:active={activeRoom === "payout"}
          />
          <rect
            x="640"
            y="190"
            width="540"
            height="148"
            class="svg-room"
            class:active={activeRoom === "inspection"}
          />

          <!-- Paredes externas com aberturas de janela -->
          <path
            d="M 20 18 H 1180 V 338 H 20 Z"
            stroke="var(--ivory)"
            stroke-width="2.4"
          />
          <!-- Linhas duplas de janela nas paredes externas -->
          <line
            x1="120"
            y1="18"
            x2="260"
            y2="18"
            stroke="var(--petrol)"
            stroke-width="4"
          />
          <line
            x1="120"
            y1="16"
            x2="260"
            y2="16"
            stroke="var(--ivory)"
            stroke-width="1.2"
          />
          <line
            x1="120"
            y1="20"
            x2="260"
            y2="20"
            stroke="var(--ivory)"
            stroke-width="1.2"
          />

          <line
            x1="500"
            y1="18"
            x2="650"
            y2="18"
            stroke="var(--petrol)"
            stroke-width="4"
          />
          <line
            x1="500"
            y1="16"
            x2="650"
            y2="16"
            stroke="var(--ivory)"
            stroke-width="1.2"
          />
          <line
            x1="500"
            y1="20"
            x2="650"
            y2="20"
            stroke="var(--ivory)"
            stroke-width="1.2"
          />

          <line
            x1="910"
            y1="18"
            x2="1060"
            y2="18"
            stroke="var(--petrol)"
            stroke-width="4"
          />
          <line
            x1="910"
            y1="16"
            x2="1060"
            y2="16"
            stroke="var(--ivory)"
            stroke-width="1.2"
          />
          <line
            x1="910"
            y1="20"
            x2="1060"
            y2="20"
            stroke="var(--ivory)"
            stroke-width="1.2"
          />

          <!-- Paredes internas com vãos de porta -->
          <!-- Divisória 01 | 02 (x=360, vão y=96..140) -->
          <path
            d="M 360 18 V 96 M 360 140 V 190"
            stroke="var(--ivory)"
            stroke-width="2"
          />
          <!-- Divisória 02 | 03 (x=780, vão y=96..140) -->
          <path
            d="M 780 18 V 96 M 780 140 V 190"
            stroke="var(--ivory)"
            stroke-width="2"
          />
          <!-- Parede horizontal central (y=190) com vãos em 04 (x=270..314), 03->05 (x=940..984) -->
          <path
            d="M 20 190 H 270 M 314 190 H 940 M 984 190 H 1180"
            stroke="var(--ivory)"
            stroke-width="2"
          />
          <!-- Divisória 04 | 05 (x=640, vão y=244..288) -->
          <path
            d="M 640 190 V 244 M 640 288 V 338"
            stroke="var(--ivory)"
            stroke-width="2"
          />

          <!-- PORTA 01: entrada de Captação (vão na parede esquerda x=20, y=96..140) -->
          <g class="door-group" class:open={activeRoom === "capture"}>
            <line
              x1="20"
              y1="96"
              x2="20"
              y2="140"
              stroke="var(--petrol)"
              stroke-width="4"
            />
            <path d="M 20 140 A 44 44 0 0 0 64 96" class="door-arc" />
            <g
              class="door-leaf leaf-capture"
              style="transform-origin: 20px 96px"
            >
              <line x1="20" y1="96" x2="20" y2="140" class="door-blade" />
              <circle cx="20" cy="96" r="2.6" class="door-hinge" />
            </g>
          </g>

          <!-- PORTA 02: passagem 01 -> 02 (dobradiça x=360, y=96) -->
          <g class="door-group" class:open={activeRoom === "contract"}>
            <path d="M 360 140 A 44 44 0 0 0 404 96" class="door-arc" />
            <g
              class="door-leaf leaf-contract"
              style="transform-origin: 360px 96px"
            >
              <line x1="360" y1="96" x2="360" y2="140" class="door-blade" />
              <circle cx="360" cy="96" r="2.6" class="door-hinge" />
            </g>
          </g>

          <!-- PORTA 03: passagem 02 -> 03 (dobradiça x=780, y=96) -->
          <g class="door-group" class:open={activeRoom === "rent"}>
            <path d="M 780 140 A 44 44 0 0 0 824 96" class="door-arc" />
            <g class="door-leaf leaf-rent" style="transform-origin: 780px 96px">
              <line x1="780" y1="96" x2="780" y2="140" class="door-blade" />
              <circle cx="780" cy="96" r="2.6" class="door-hinge" />
            </g>
          </g>

          <!-- PORTA 04: passagem corredor -> Repasse (dobradiça x=270, y=190) -->
          <g class="door-group" class:open={activeRoom === "payout"}>
            <path d="M 314 190 A 44 44 0 0 1 270 234" class="door-arc" />
            <g
              class="door-leaf leaf-payout"
              style="transform-origin: 270px 190px"
            >
              <line x1="270" y1="190" x2="314" y2="190" class="door-blade" />
              <circle cx="270" cy="190" r="2.6" class="door-hinge" />
            </g>
          </g>

          <!-- PORTA 05: passagem 03 -> Vistoria/Manutenção (dobradiça x=940, y=190) -->
          <g class="door-group" class:open={activeRoom === "inspection"}>
            <path d="M 984 190 A 44 44 0 0 1 940 234" class="door-arc" />
            <g
              class="door-leaf leaf-inspection"
              style="transform-origin: 940px 190px"
            >
              <line x1="940" y1="190" x2="984" y2="190" class="door-blade" />
              <circle cx="940" cy="190" r="2.6" class="door-hinge" />
            </g>
          </g>

          <!-- Cotas arquitetônicas externas com traços de 45° -->
          <line
            x1="20"
            y1="8"
            x2="1180"
            y2="8"
            stroke="rgba(242, 235, 217, 0.38)"
            stroke-width="1"
          />
          <path
            d="M 17 11 L 23 5 M 357 11 L 363 5 M 777 11 L 783 5 M 1177 11 L 1183 5"
            stroke="rgba(242, 235, 217, 0.72)"
            stroke-width="1.2"
          />
          <line
            x1="20"
            y1="348"
            x2="1180"
            y2="348"
            stroke="rgba(242, 235, 217, 0.38)"
            stroke-width="1"
          />
          <path
            d="M 17 351 L 23 345 M 637 351 L 643 345 M 1177 351 L 1183 345"
            stroke="rgba(242, 235, 217, 0.72)"
            stroke-width="1.2"
          />
        </svg>

        <!-- Regiões clicáveis posicionadas sobre os cômodos da planta -->
        <button
          type="button"
          role="tab"
          aria-selected={activeRoom === "capture"}
          class="room-hit r-capture"
          class:active={activeRoom === "capture"}
          onclick={() => selectRoom("capture")}
        >
          <span class="room-code">01 · {t("Captação / Visita")}</span>
          <strong class="room-name">{t("Funil e visita")}</strong>
          <span class="room-cota">{ROOMS[0].cota}</span>
          <span class="room-key">{t(ROOMS[0].keyTag)}</span>
        </button>

        <button
          type="button"
          role="tab"
          aria-selected={activeRoom === "contract"}
          class="room-hit r-contract"
          class:active={activeRoom === "contract"}
          onclick={() => selectRoom("contract")}
        >
          <span class="room-code">02 · {t("Contrato")}</span>
          <strong class="room-name">{t("Vigência e reajuste")}</strong>
          <span class="room-cota">{ROOMS[1].cota}</span>
          <span class="room-key">{t(ROOMS[1].keyTag)}</span>
        </button>

        <button
          type="button"
          role="tab"
          aria-selected={activeRoom === "rent"}
          class="room-hit r-rent"
          class:active={activeRoom === "rent"}
          onclick={() => selectRoom("rent")}
        >
          <span class="room-code">03 · {t("Aluguel")}</span>
          <strong class="room-name">{t("Cobrança mensal")}</strong>
          <span class="room-cota">{ROOMS[2].cota}</span>
          <span class="room-key">{t(ROOMS[2].keyTag)}</span>
        </button>

        <button
          type="button"
          role="tab"
          aria-selected={activeRoom === "payout"}
          class="room-hit r-payout"
          class:active={activeRoom === "payout"}
          onclick={() => selectRoom("payout")}
        >
          <span class="room-code">04 · {t("Repasse")}</span>
          <strong class="room-name">{t("Repasse ao proprietário")}</strong>
          <span class="room-cota">{ROOMS[3].cota}</span>
          <span class="room-key">{t(ROOMS[3].keyTag)}</span>
        </button>

        <button
          type="button"
          role="tab"
          aria-selected={activeRoom === "inspection"}
          class="room-hit r-inspection"
          class:active={activeRoom === "inspection"}
          onclick={() => selectRoom("inspection")}
        >
          <span class="room-code">05 · {t("Vistoria / Manutenção")}</span>
          <strong class="room-name">{t("Vistoria e chamados")}</strong>
          <span class="room-cota">{ROOMS[4].cota}</span>
          <span class="room-key">{t(ROOMS[4].keyTag)}</span>
        </button>
      </div>

      <!-- PLANTA BAIXA MOBILE (<=760px): composição vertical própria, metáfora reconhecível na 1ª tela -->
      <div
        class="floorplan-mobile"
        role="tablist"
        aria-label={t("Cômodos da carteira")}
      >
        <div class="mob-cota-rail" aria-hidden="true">
          <span>01</span>
          <span class="mob-cota-line"></span>
          <span>05</span>
        </div>
        <div class="mob-rooms">
          {#each ROOMS as room (room.id)}
            <button
              type="button"
              role="tab"
              aria-selected={activeRoom === room.id}
              class="mob-room"
              class:wide={room.id === "inspection"}
              class:active={activeRoom === room.id}
              onclick={() => selectRoom(room.id)}
            >
              <span class="mob-room-head">
                <span class="mob-code">{room.code}</span>
                <svg
                  class="mob-door"
                  class:open={activeRoom === room.id}
                  width="22"
                  height="22"
                  viewBox="0 0 24 24"
                  fill="none"
                  aria-hidden="true"
                >
                  <path d="M 4 5 A 15 15 0 0 1 19 20" class="mob-door-arc" />
                  <g class="mob-door-leaf" style="transform-origin: 4px 20px">
                    <line x1="4" y1="20" x2="4" y2="5" class="mob-door-blade" />
                    <circle cx="4" cy="20" r="2" class="door-hinge" />
                  </g>
                </svg>
              </span>
              <strong>{t(room.shortLabel)}</strong>
              <span class="mob-key">{t(room.keyTag)}</span>
            </button>
          {/each}
        </div>
      </div>

      <!-- PRANCHA DO CÔMODO ATIVO: prova viva com dados de demonstração rotulados -->
      <div class="room-proof" role="tabpanel" aria-label={t(currentRoom.title)}>
        <div class="proof-head">
          <div class="proof-title-group">
            <span class="proof-badge">
              {t("Cômodo")}
              {currentRoom.code} · {t(currentRoom.shortLabel)}
            </span>
            <h2>{t(currentRoom.title)}</h2>
            <p class="proof-one-line">{t(currentRoom.summary)}</p>
          </div>
          <div class="proof-meta">
            <span class="demo-pill">{t("Dados de demonstração")}</span>
            <button
              type="button"
              class="next-door-btn"
              onclick={() => selectRoom(currentRoom.nextId)}
            >
              {t(currentRoom.nextLabel)} →
            </button>
          </div>
        </div>

        {#key activeRoom}
          <div class="proof-stage">
            {#if activeRoom === "capture"}
              <div class="proof-grid">
                <div class="proof-cell">
                  <span class="cell-k">{t("Imóvel")}</span>
                  <strong class="cell-v"
                    >AP-101 · {t(
                      "Apartamento 2 quartos — Vila Mariana",
                    )}</strong
                  >
                  <span class="cell-sub"
                    >68 m² · 2 {t("Quartos")} · {money(baseRentCents)}</span
                  >
                </div>
                <div class="proof-cell">
                  <span class="cell-k">{t("Visita")}</span>
                  <strong class="cell-v">Marina Costa · 20/12 · 10:30</strong>
                  <span class="cell-sub"
                    >{t("Origem")}: Portal · {t("Realizada")}</span
                  >
                </div>
                <div class="proof-cell highlight">
                  <span class="cell-k">{t("Proposta")}</span>
                  <strong class="cell-v num-inline"
                    >{money(baseRentCents)}</strong
                  >
                  <span class="cell-sub"
                    >{t("Garantia")}: {t("Seguro fiança")} · {t("Aceita")}</span
                  >
                </div>
              </div>
            {:else if activeRoom === "contract"}
              <div class="proof-grid">
                <div class="proof-cell">
                  <span class="cell-k">{t("Imóvel / inquilino")}</span>
                  <strong class="cell-v">AP-101 · Marina Costa</strong>
                  <span class="cell-sub"
                    >{t("Proprietário")}: Helena Prado · {t("vence dia")} 10</span
                  >
                </div>
                <div class="proof-cell">
                  <span class="cell-k">{t("Vigência")} & {t("Garantia")}</span>
                  <strong class="cell-v num-inline"
                    >01/01/2026 – 31/01/2027</strong
                  >
                  <span class="cell-sub"
                    >{t("Seguro fiança")} · {t("Taxa de administração")} 10%</span
                  >
                </div>
                <div class="proof-cell highlight">
                  <span class="cell-k"
                    >{t("Aluguel")} ({readjustApplied
                      ? "IGP-M +4,50%"
                      : t("Base")})</span
                  >
                  <strong class="cell-v num-inline"
                    >{money(effectiveRentCents)}</strong
                  >
                  <div class="inline-toggle">
                    <button
                      type="button"
                      class="mini-switch"
                      class:active={readjustApplied}
                      aria-pressed={readjustApplied}
                      onclick={() => (readjustApplied = !readjustApplied)}
                    >
                      {readjustApplied
                        ? t("Reajuste aplicado (+4,50%)")
                        : t("Simular reajuste IGP-M +4,50%")}
                    </button>
                  </div>
                </div>
              </div>
            {:else if activeRoom === "rent"}
              <div class="proof-grid">
                <div class="proof-cell">
                  <span class="cell-k">{t("Cobrança do mês")} · AP-101</span>
                  <strong class="cell-v num-inline"
                    >{money(totalDueCents)}</strong
                  >
                  <span class="cell-sub">
                    {t("Aluguel")}
                    {money(effectiveRentCents)} + {t("Condomínio")}
                    {money(condoCents)} + {t("IPTU")}
                    {money(iptuCents)}
                  </span>
                </div>
                <div class="proof-cell">
                  <span class="cell-k">{t("Forma de pagamento")}</span>
                  <strong class="cell-v">
                    {partialPayment
                      ? t("Parcial (50%) via Pix")
                      : t("Pix copia-e-cola · 1–12x")}
                  </strong>
                  <div class="inline-toggle">
                    <button
                      type="button"
                      class="mini-switch"
                      class:active={partialPayment}
                      aria-pressed={partialPayment}
                      onclick={() => (partialPayment = !partialPayment)}
                    >
                      {partialPayment
                        ? t("Ver quitação integral")
                        : t("Simular pagamento parcial")}
                    </button>
                  </div>
                </div>
                <div class="proof-cell highlight">
                  <span class="cell-k">{t("Recebido")} / {t("Saldo")}</span>
                  <strong class="cell-v num-inline"
                    >{money(receivedNowCents)}</strong
                  >
                  <span class="cell-sub">
                    {t("Saldo")}: {money(remainingCents)} · SL-310 {t(
                      "Vencido há 4 dias",
                    )}
                  </span>
                </div>
              </div>
            {:else if activeRoom === "payout"}
              <div class="proof-grid">
                <div class="proof-cell">
                  <span class="cell-k">{t("Proprietário")}</span>
                  <strong class="cell-v">Helena Prado · AP-101</strong>
                  <span class="cell-sub"
                    >{t("Chave Pix")}: helena@exemplo.com</span
                  >
                </div>
                <div class="proof-cell">
                  <span class="cell-k">{t("Recebido")} − {t("Taxa")} (10%)</span
                  >
                  <strong class="cell-v num-inline">
                    {money(effectiveRentCents)} − {money(adminFeeCents)}
                  </strong>
                  <span class="cell-sub">{t("Descontos")}: R$ 0,00</span>
                </div>
                <div class="proof-cell highlight">
                  <span class="cell-k">{t("Líquido")}</span>
                  <strong class="cell-v num-inline"
                    >{money(netPayoutCents)}</strong
                  >
                  <span class="cell-sub"
                    >{t("Pronto para quitação na chave Pix do dono")}</span
                  >
                </div>
              </div>
            {:else}
              <div class="proof-grid">
                <div class="proof-cell">
                  <span class="cell-k"
                    >{t("Vistoria de")} {t("Entrada").toLowerCase()}</span
                  >
                  <strong class="cell-v">AP-101 · 02/01/2026</strong>
                  <span class="cell-sub">
                    {t("Sala de estar")}: {t("Bom")} · {t("Cozinha")}: {t(
                      "Desgastado",
                    )} ·
                    {t("Quarto")}: {t("Danificado")}
                  </span>
                </div>
                <div class="proof-cell">
                  <span class="cell-k">{t("Chamado")} · {t("Alta")}</span>
                  <strong class="cell-v">{t("Vazamento no banheiro")}</strong>
                  <span class="cell-sub"
                    >{t("Quem paga")}: {t("Proprietário")} · {t("Aberto")}</span
                  >
                </div>
                <div class="proof-cell highlight">
                  <span class="cell-k">{t("Custo")}</span>
                  <strong class="cell-v num-inline">{money(45000)}</strong>
                  <span class="cell-sub"
                    >{t("Dedutível no próximo repasse do imóvel")}</span
                  >
                </div>
              </div>
            {/if}
          </div>
        {/key}
      </div>
    </section>

    <!-- PERCURSO POR ROLAGEM: cada etapa da planta conectada em sequência -->
    <section class="walkthrough" aria-label={t("Percurso da carteira")}>
      <div class="section-head">
        <span class="eyebrow">{t("Percurso da planta")} · 01–05</span>
        <h2>{t("Um único fluxo, sem planilhas paralelas.")}</h2>
        <p class="support">
          {t(
            "Cada cômodo entrega o dado pronto para o seguinte na mesma carteira.",
          )}
        </p>
      </div>

      <ol class="corridor">
        {#each ROOMS as room (room.id)}
          <li
            class="corridor-step"
            class:active={activeRoom === room.id}
            data-room-step={room.id}
          >
            <button
              type="button"
              class="step-btn"
              onclick={() => {
                selectRoom(room.id);
                window.scrollTo({ top: 0, behavior: "smooth" });
              }}
            >
              <span class="step-num">{room.code}</span>
              <span class="step-body">
                <strong>{t(room.shortLabel)}</strong>
                <span>{t(room.summary)}</span>
              </span>
              <span class="step-tag">{t(room.keyTag)}</span>
            </button>
          </li>
        {/each}
      </ol>
    </section>

    <!-- QUADRO DE PLANOS: limites reais do sistema, estilo tabela técnica de planta -->
    <section class="plans-sheet" aria-label={t("Planos")}>
      <div class="section-head">
        <span class="eyebrow">{t("Quadro de capacidade")}</span>
        <h2>{t("Planos")}</h2>
        <p class="support">
          {t(
            "Pagar o plano por Pix, Stripe ou Mercado Pago, em até 12 vezes e com pagamento parcial.",
          )}
        </p>
      </div>

      <div class="bp-table-wrap">
        <table class="bp-table">
          <thead>
            <tr>
              <th>{t("Plano")}</th>
              <th>{t("Carteira")}</th>
              <th class="num">{t("Por mês")}</th>
              <th></th>
            </tr>
          </thead>
          <tbody>
            {#each PLANS as plan (plan.name)}
              <tr>
                <td><strong>{t(plan.name)}</strong></td>
                <td>{t(plan.detail)}</td>
                <td class="num">{money(plan.price)}</td>
                <td class="num">
                  <button class="bp-link" onclick={() => onEnter("register")}>
                    {t("Escolher")}
                  </button>
                </td>
              </tr>
            {/each}
          </tbody>
        </table>
      </div>
    </section>
  </main>

  <footer class="carimbo">
    <div class="carimbo-grid">
      <div class="carimbo-brand">
        <Logo size={22} variant="dark" />
        <div>
          <strong>ALVRA</strong>
          <span>{t("Imobiliária e locação, da captação ao repasse.")}</span>
        </div>
      </div>
      <div class="carimbo-spec">
        <span>{t("Projeto")}</span>
        <strong>{t("Planta da carteira")}</strong>
      </div>
      <div class="carimbo-cta">
        <button class="btn btn-cta" onclick={() => onEnter("register")}>
          {t("Abrir carteira de imóveis")}
        </button>
      </div>
    </div>
  </footer>
</div>

<style>
  .landing {
    min-height: 100vh;
    background-color: var(--petrol);
    background-image:
      linear-gradient(rgba(242, 235, 217, 0.045) 1px, transparent 1px),
      linear-gradient(90deg, rgba(242, 235, 217, 0.045) 1px, transparent 1px);
    background-size: 32px 32px;
    color: var(--ivory);
    overflow-x: clip;
  }

  /* Header arquitetônico */
  .top {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 12px;
    padding: 10px 28px;
    background: rgba(6, 46, 45, 0.92);
    backdrop-filter: blur(8px);
    border-bottom: 1px solid rgba(242, 235, 217, 0.22);
    position: sticky;
    top: 0;
    z-index: 40;
  }
  .brand-group {
    display: flex;
    align-items: center;
    gap: 14px;
    min-width: 0;
  }
  .brand {
    display: flex;
    align-items: center;
    gap: 9px;
    font-size: 16px;
    font-weight: 800;
    letter-spacing: 0.1em;
    color: var(--ivory);
  }
  .top-cota {
    font-size: 10px;
    font-weight: 700;
    letter-spacing: 0.14em;
    text-transform: uppercase;
    color: var(--ivory-muted);
    padding-left: 14px;
    border-left: 1px solid rgba(242, 235, 217, 0.24);
    white-space: nowrap;
  }
  .top-actions {
    display: flex;
    align-items: center;
    gap: 10px;
    flex: none;
  }
  .locale-dark {
    --lp-bg: rgba(8, 63, 62, 0.9);
    --lp-border: rgba(242, 235, 217, 0.3);
    --lp-hover-border: var(--ivory);
    --lp-text: var(--ivory);
    --lp-muted: var(--ivory-muted);
  }
  .btn-outline-ivory {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    min-height: 36px;
    padding: 0 14px;
    border: 1px solid rgba(242, 235, 217, 0.42);
    border-radius: 4px;
    background: transparent;
    color: var(--ivory);
    font-weight: 600;
    cursor: pointer;
    white-space: nowrap;
    transition:
      background-color 140ms ease,
      border-color 140ms ease;
  }
  .btn-outline-ivory:hover {
    background: rgba(242, 235, 217, 0.1);
    border-color: var(--ivory);
  }

  main {
    max-width: 1260px;
    margin: 0 auto;
    padding: 12px 24px 44px;
  }

  /* Prancha principal da planta */
  .sheet {
    border: 1px solid rgba(242, 235, 217, 0.34);
    background: rgba(6, 46, 45, 0.68);
    border-radius: 4px;
    padding: 12px 18px 14px;
    box-shadow: 0 24px 60px rgba(3, 22, 21, 0.38);
  }
  .sheet-cota-top {
    display: flex;
    align-items: center;
    gap: 12px;
    font-size: 10px;
    font-weight: 700;
    letter-spacing: 0.14em;
    text-transform: uppercase;
    color: var(--ivory-muted);
    margin-bottom: 8px;
  }
  .cota-line {
    flex: 1;
    height: 1px;
    background: rgba(242, 235, 217, 0.24);
  }

  .title-band {
    display: flex;
    align-items: flex-end;
    justify-content: space-between;
    gap: 20px;
    padding-bottom: 12px;
    border-bottom: 1px solid rgba(242, 235, 217, 0.2);
    margin-bottom: 10px;
  }
  .title-copy {
    min-width: 0;
  }
  .eyebrow {
    display: inline-block;
    font-size: 10.5px;
    font-weight: 700;
    letter-spacing: 0.16em;
    text-transform: uppercase;
    color: var(--orange-soft);
    margin-bottom: 6px;
  }
  .title-copy h1 {
    font-size: clamp(28px, 3.6vw, 44px);
    font-weight: 800;
    line-height: 1.06;
    letter-spacing: -0.025em;
    color: var(--ivory);
  }
  .support {
    margin: 7px 0 0;
    font-size: 14px;
    color: var(--ivory-muted);
    max-width: 72ch;
  }

  .title-cta {
    display: flex;
    align-items: center;
    gap: 8px;
    flex: none;
  }
  .cta-main {
    min-height: 44px;
    padding: 0 20px;
    font-size: 14px;
    letter-spacing: 0.01em;
  }

  /* Popover informativo (i) */
  .info-wrap {
    position: relative;
  }
  .info-btn {
    width: 44px;
    height: 44px;
    border-radius: 4px;
    border: 1px solid rgba(242, 235, 217, 0.36);
    background: rgba(8, 63, 62, 0.9);
    color: var(--ivory);
    font-size: 15px;
    font-weight: 800;
    font-style: italic;
    cursor: pointer;
  }
  .info-btn:hover {
    border-color: var(--orange);
    color: var(--orange-soft);
  }
  .info-pop {
    position: absolute;
    right: 0;
    top: calc(100% + 8px);
    width: min(320px, calc(100vw - 40px));
    padding: 14px 16px;
    background: var(--surface);
    color: var(--text);
    border: 1px solid var(--border);
    border-top: 3px solid var(--orange);
    border-radius: 4px;
    box-shadow: 0 18px 36px rgba(3, 22, 21, 0.45);
    z-index: 50;
  }
  .info-pop strong {
    display: block;
    font-size: 13px;
    color: var(--petrol);
    margin-bottom: 6px;
  }
  .info-pop p {
    margin: 0 0 8px;
    font-size: 12.5px;
    line-height: 1.45;
  }
  .info-pop .info-note {
    margin: 0;
    color: var(--muted);
    font-size: 11.5px;
  }

  /* Planta baixa interativa desktop */
  .floorplan-desktop {
    position: relative;
    width: min(100%, 1132px);
    aspect-ratio: 1200 / 356;
    margin: 0 auto;
  }
  .plan-svg {
    width: 100%;
    height: 100%;
    display: block;
  }
  .svg-room {
    fill: rgba(11, 77, 75, 0.36);
    transition: fill 200ms ease;
  }
  .svg-room.active {
    fill: rgba(18, 102, 98, 0.72);
  }
  .door-arc {
    stroke: rgba(242, 235, 217, 0.36);
    stroke-width: 1.3;
    stroke-dasharray: 4 3;
    transition: stroke 220ms ease;
  }
  .door-blade {
    stroke: rgba(242, 235, 217, 0.78);
    stroke-width: 2.6;
    stroke-linecap: square;
    transition: stroke 220ms ease;
  }
  .door-hinge {
    fill: var(--ivory);
    transition: fill 220ms ease;
  }
  .door-leaf {
    transform: rotate(0deg);
    transition: transform 320ms cubic-bezier(0.22, 1, 0.36, 1);
  }
  .door-group.open .door-arc {
    stroke: var(--orange);
    stroke-width: 1.8;
  }
  .door-group.open .door-blade {
    stroke: var(--orange);
  }
  .door-group.open .door-hinge {
    fill: var(--orange);
  }
  /* Arco de abertura real de cada porta ao ativar o cômodo (reversível, só transform) */
  .door-group.open .leaf-capture,
  .door-group.open .leaf-contract,
  .door-group.open .leaf-rent {
    transform: rotate(-76deg);
  }
  .door-group.open .leaf-payout,
  .door-group.open .leaf-inspection {
    transform: rotate(76deg);
  }

  /* Áreas clicáveis alinhadas aos cômodos no SVG (coords em % de 1200x356) */
  .room-hit {
    position: absolute;
    display: flex;
    flex-direction: column;
    align-items: flex-start;
    justify-content: space-between;
    padding: 14px 18px 14px 26px;
    border: 0;
    background: transparent;
    color: var(--ivory);
    text-align: left;
    cursor: pointer;
    transition: background-color 180ms ease;
  }
  .room-hit:hover {
    background: rgba(242, 235, 217, 0.05);
  }
  .room-hit:focus-visible {
    outline: 2px solid var(--orange);
    outline-offset: -3px;
  }
  .r-capture {
    left: 1.7%;
    top: 5.1%;
    width: 28.3%;
    height: 48.3%;
    padding-left: 54px;
  }
  .r-contract {
    left: 30%;
    top: 5.1%;
    width: 35%;
    height: 48.3%;
    padding-left: 54px;
  }
  .r-rent {
    left: 65%;
    top: 5.1%;
    width: 33.3%;
    height: 48.3%;
    padding-left: 54px;
  }
  .r-payout {
    left: 1.7%;
    top: 53.4%;
    width: 51.6%;
    height: 41.5%;
  }
  .r-inspection {
    left: 53.3%;
    top: 53.4%;
    width: 45%;
    height: 41.5%;
  }

  .room-code {
    font-size: 10.5px;
    font-weight: 700;
    letter-spacing: 0.14em;
    text-transform: uppercase;
    color: var(--ivory-muted);
  }
  .room-hit.active .room-code {
    color: var(--orange-soft);
  }
  .room-name {
    font-size: clamp(14px, 1.35vw, 18px);
    font-weight: 700;
    letter-spacing: -0.01em;
    color: var(--ivory);
  }
  .room-cota {
    position: absolute;
    top: 12px;
    right: 14px;
    font-size: 10px;
    font-weight: 600;
    font-variant-numeric: tabular-nums;
    letter-spacing: 0.08em;
    color: rgba(242, 235, 217, 0.62);
  }
  .room-key {
    display: inline-flex;
    align-items: center;
    padding: 3px 8px;
    border: 1px solid rgba(242, 235, 217, 0.28);
    border-radius: 2px;
    background: rgba(5, 40, 39, 0.56);
    font-size: 11px;
    font-weight: 600;
    font-variant-numeric: tabular-nums;
    color: var(--ivory);
    opacity: 0.78;
    transform: translateY(3px);
    transition:
      transform 260ms cubic-bezier(0.22, 1, 0.36, 1),
      opacity 220ms ease,
      border-color 220ms ease,
      background-color 220ms ease;
  }
  .room-hit.active .room-key {
    opacity: 1;
    transform: translateY(0);
    border-color: var(--orange);
    background: rgba(232, 106, 51, 0.18);
    color: var(--ivory);
  }

  /* Planta mobile oculta no desktop */
  .floorplan-mobile {
    display: none;
  }

  /* Prancha do cômodo ativo (prova viva) */
  .room-proof {
    margin-top: 10px;
    scroll-margin-top: 72px;
    border-top: 2px solid var(--orange);
    background: rgba(5, 36, 35, 0.88);
    border-left: 1px solid rgba(242, 235, 217, 0.2);
    border-right: 1px solid rgba(242, 235, 217, 0.2);
    border-bottom: 1px solid rgba(242, 235, 217, 0.2);
    border-radius: 3px;
    padding: 12px 16px 14px;
  }
  .proof-head {
    display: flex;
    align-items: flex-start;
    justify-content: space-between;
    gap: 14px;
    margin-bottom: 12px;
  }
  .proof-badge {
    display: inline-block;
    font-size: 10px;
    font-weight: 700;
    letter-spacing: 0.14em;
    text-transform: uppercase;
    color: var(--orange-soft);
    margin-bottom: 3px;
  }
  .proof-title-group h2 {
    font-size: 18px;
    font-weight: 800;
    color: var(--ivory);
  }
  .proof-one-line {
    margin: 3px 0 0;
    font-size: 13px;
    color: var(--ivory-muted);
  }
  .proof-meta {
    display: flex;
    align-items: center;
    gap: 10px;
    flex-wrap: wrap;
    justify-content: flex-end;
    flex: none;
  }
  .demo-pill {
    font-size: 10px;
    font-weight: 700;
    letter-spacing: 0.1em;
    text-transform: uppercase;
    padding: 4px 8px;
    border: 1px solid rgba(242, 235, 217, 0.3);
    border-radius: 2px;
    color: var(--ivory-muted);
    white-space: nowrap;
  }
  .next-door-btn {
    min-height: 36px;
    padding: 0 12px;
    border: 1px solid var(--orange);
    border-radius: 4px;
    background: rgba(232, 106, 51, 0.14);
    color: var(--ivory);
    font-weight: 700;
    font-size: 12px;
    cursor: pointer;
    white-space: nowrap;
    transition: background-color 140ms ease;
  }
  .next-door-btn:hover {
    background: rgba(232, 106, 51, 0.28);
  }

  @keyframes key-settle {
    from {
      opacity: 0;
      transform: translateY(6px);
    }
    to {
      opacity: 1;
      transform: translateY(0);
    }
  }
  .proof-stage {
    animation: key-settle 220ms cubic-bezier(0.22, 1, 0.36, 1);
  }
  .proof-grid {
    display: grid;
    grid-template-columns: 1.2fr 1.05fr 1fr;
    gap: 10px;
  }
  .proof-cell {
    padding: 11px 14px;
    border: 1px solid rgba(242, 235, 217, 0.2);
    border-radius: 3px;
    background: rgba(8, 63, 62, 0.56);
    display: flex;
    flex-direction: column;
    gap: 4px;
    min-width: 0;
  }
  .proof-cell.highlight {
    border-color: rgba(232, 106, 51, 0.65);
    background: rgba(232, 106, 51, 0.11);
  }
  .cell-k {
    font-size: 10px;
    font-weight: 700;
    letter-spacing: 0.12em;
    text-transform: uppercase;
    color: var(--ivory-muted);
  }
  .cell-v {
    font-size: 15px;
    font-weight: 700;
    color: var(--ivory);
  }
  .num-inline {
    font-variant-numeric: tabular-nums;
  }
  .cell-sub {
    font-size: 12px;
    color: var(--ivory-muted);
    font-variant-numeric: tabular-nums;
  }
  .inline-toggle {
    margin-top: 3px;
  }
  .mini-switch {
    min-height: 30px;
    scroll-margin-top: 72px;
    padding: 4px 9px;
    border: 1px solid rgba(242, 235, 217, 0.42);
    border-radius: 3px;
    background: rgba(5, 36, 35, 0.72);
    color: var(--ivory);
    font-size: 11.5px;
    font-weight: 600;
    cursor: pointer;
    transition:
      border-color 140ms ease,
      background-color 140ms ease;
  }
  .mini-switch:hover {
    border-color: var(--orange);
  }
  .mini-switch.active {
    border-color: var(--orange);
    background: var(--orange);
    color: var(--ink-on-orange);
    font-weight: 700;
  }

  /* Percurso da planta (scroll walkthrough) */
  .walkthrough {
    margin-top: 84px;
  }
  .plans-sheet {
    margin-top: 48px;
  }
  .section-head {
    margin-bottom: 16px;
  }
  .section-head h2 {
    font-size: clamp(22px, 2.5vw, 30px);
    font-weight: 800;
    color: var(--ivory);
  }
  .corridor {
    list-style: none;
    margin: 0;
    padding: 0;
    border: 1px solid rgba(242, 235, 217, 0.28);
    border-radius: 4px;
    background: rgba(6, 46, 45, 0.6);
  }
  .corridor-step {
    border-bottom: 1px solid rgba(242, 235, 217, 0.16);
  }
  .corridor-step:last-child {
    border-bottom: 0;
  }
  .step-btn {
    width: 100%;
    display: grid;
    grid-template-columns: 52px 1fr auto;
    align-items: center;
    gap: 14px;
    padding: 15px 18px;
    border: 0;
    border-left: 3px solid transparent;
    background: transparent;
    color: var(--ivory);
    text-align: left;
    cursor: pointer;
    transition:
      background-color 160ms ease,
      border-color 160ms ease;
  }
  .step-btn:hover {
    background: rgba(242, 235, 217, 0.05);
  }
  .corridor-step.active .step-btn {
    border-left-color: var(--orange);
    background: rgba(232, 106, 51, 0.1);
  }
  .step-num {
    font-size: 13px;
    font-weight: 800;
    font-variant-numeric: tabular-nums;
    letter-spacing: 0.1em;
    color: var(--orange-soft);
  }
  .step-body {
    display: flex;
    flex-direction: column;
    gap: 2px;
    min-width: 0;
  }
  .step-body strong {
    font-size: 15px;
    font-weight: 700;
  }
  .step-body span {
    font-size: 13px;
    color: var(--ivory-muted);
  }
  .step-tag {
    font-size: 11px;
    font-weight: 600;
    font-variant-numeric: tabular-nums;
    padding: 4px 8px;
    border: 1px solid rgba(242, 235, 217, 0.24);
    border-radius: 2px;
    color: var(--ivory);
    white-space: nowrap;
  }

  /* Quadro técnico de planos */
  .bp-table-wrap {
    border: 1px solid rgba(242, 235, 217, 0.3);
    border-top: 2px solid var(--ivory);
    border-radius: 4px;
    background: rgba(6, 46, 45, 0.72);
    overflow-x: auto;
  }
  .bp-table {
    width: 100%;
    min-width: 0;
    border-collapse: collapse;
  }
  .bp-table th {
    background: rgba(242, 235, 217, 0.08);
    color: var(--ivory);
    border-bottom: 1px solid rgba(242, 235, 217, 0.24);
    border-right: 1px solid rgba(242, 235, 217, 0.12);
    font-size: 10.5px;
    letter-spacing: 0.12em;
  }
  .bp-table td {
    color: var(--ivory);
    border-bottom: 1px solid rgba(242, 235, 217, 0.14);
    padding: 12px 14px;
  }
  .bp-table tbody tr {
    cursor: default;
  }
  .bp-table tbody tr:hover {
    background: rgba(242, 235, 217, 0.05);
  }
  .bp-link {
    border: 0;
    background: none;
    color: var(--orange-soft);
    font-weight: 700;
    cursor: pointer;
    padding: 6px 4px;
  }
  .bp-link:hover {
    color: var(--ivory);
    text-decoration: underline;
    text-underline-offset: 3px;
  }

  /* Carimbo técnico (footer) */
  .carimbo {
    border-top: 1px solid rgba(242, 235, 217, 0.24);
    background: rgba(5, 36, 35, 0.9);
  }
  .carimbo-grid {
    max-width: 1260px;
    margin: 0 auto;
    padding: 20px 24px;
    display: grid;
    grid-template-columns: 1.5fr 1fr auto;
    align-items: center;
    gap: 16px;
  }
  .carimbo-brand {
    display: flex;
    align-items: center;
    gap: 10px;
  }
  .carimbo-brand strong {
    display: block;
    letter-spacing: 0.1em;
    font-size: 13px;
  }
  .carimbo-brand span {
    display: block;
    font-size: 12px;
    color: var(--ivory-muted);
  }
  .carimbo-spec {
    border-left: 1px solid rgba(242, 235, 217, 0.2);
    padding-left: 16px;
  }
  .carimbo-spec span {
    display: block;
    font-size: 10px;
    letter-spacing: 0.14em;
    text-transform: uppercase;
    color: var(--ivory-muted);
  }
  .carimbo-spec strong {
    font-size: 13px;
    color: var(--ivory);
  }

  /* MOBILE 390: composição arquitetônica própria e reconhecível na 1ª tela */
  @media (max-width: 760px) {
    .top {
      padding: 8px 14px;
    }
    .top-cota {
      display: none;
    }
    .btn-outline-ivory {
      min-height: 44px;
      padding: 0 12px;
    }
    .locale-dark :global(.lang-btn) {
      min-height: 44px;
    }
    main {
      padding: 12px 12px 32px;
    }
    .sheet {
      padding: 12px;
    }
    .sheet-cota-top {
      margin-bottom: 8px;
      font-size: 9.5px;
    }
    .title-band {
      flex-direction: column;
      align-items: stretch;
      gap: 12px;
      padding-bottom: 12px;
      margin-bottom: 12px;
    }
    .title-copy h1 {
      font-size: 27px;
    }
    .support {
      font-size: 13px;
    }
    .title-cta {
      width: 100%;
    }
    .cta-main {
      flex: 1;
      min-height: 46px;
    }

    .floorplan-desktop {
      display: none;
    }
    .floorplan-mobile {
      display: grid;
      grid-template-columns: 20px 1fr;
      gap: 8px;
      align-items: stretch;
    }
    .mob-cota-rail {
      display: flex;
      flex-direction: column;
      align-items: center;
      gap: 4px;
      padding: 4px 0;
      font-size: 9px;
      font-weight: 700;
      font-variant-numeric: tabular-nums;
      color: var(--ivory-muted);
    }
    .mob-cota-line {
      flex: 1;
      width: 1px;
      background: rgba(242, 235, 217, 0.35);
    }
    .mob-rooms {
      display: grid;
      grid-template-columns: 1fr 1fr;
      border: 2px solid var(--ivory);
      background: rgba(8, 63, 62, 0.45);
    }
    .mob-room {
      display: flex;
      flex-direction: column;
      align-items: flex-start;
      gap: 3px;
      padding: 9px 10px;
      min-height: 74px;
      border: 0;
      border-right: 1px solid rgba(242, 235, 217, 0.48);
      border-bottom: 1px solid rgba(242, 235, 217, 0.48);
      background: transparent;
      color: var(--ivory);
      text-align: left;
      cursor: pointer;
    }
    .mob-room:nth-child(2n) {
      border-right: 0;
    }
    .mob-room.wide {
      grid-column: 1 / -1;
      border-right: 0;
      border-bottom: 0;
      min-height: 62px;
    }
    .mob-room.active {
      background: rgba(18, 102, 98, 0.82);
      box-shadow: inset 3px 0 0 var(--orange);
    }
    .mob-room-head {
      width: 100%;
      display: flex;
      align-items: center;
      justify-content: space-between;
    }
    .mob-code {
      font-size: 10px;
      font-weight: 800;
      letter-spacing: 0.14em;
      color: var(--ivory-muted);
    }
    .mob-room.active .mob-code {
      color: var(--orange-soft);
    }
    .mob-room strong {
      font-size: 12.5px;
      font-weight: 700;
      line-height: 1.15;
    }
    .mob-key {
      font-size: 10.5px;
      color: var(--ivory-muted);
      font-variant-numeric: tabular-nums;
    }
    .mob-door-arc {
      stroke: rgba(242, 235, 217, 0.35);
      stroke-width: 1.2;
      stroke-dasharray: 2.5 2;
    }
    .mob-door-blade {
      stroke: var(--ivory);
      stroke-width: 2;
      stroke-linecap: square;
    }
    .mob-door-leaf {
      transform: rotate(0deg);
      transition: transform 280ms cubic-bezier(0.22, 1, 0.36, 1);
    }
    .mob-door.open .mob-door-arc {
      stroke: var(--orange);
    }
    .mob-door.open .mob-door-blade {
      stroke: var(--orange);
    }
    .mob-door.open .door-hinge {
      fill: var(--orange);
    }
    .mob-door.open .mob-door-leaf {
      transform: rotate(68deg);
    }

    .room-proof {
      padding: 12px;
    }
    .proof-head {
      flex-direction: column;
      gap: 8px;
      margin-bottom: 10px;
    }
    .proof-meta {
      width: 100%;
      flex-wrap: nowrap;
      justify-content: space-between;
      gap: 6px;
    }
    .demo-pill {
      font-size: 9px;
      padding: 4px 6px;
    }
    .next-door-btn {
      min-height: 44px;
      padding: 0 10px;
      font-size: 11.5px;
    }
    .proof-grid {
      grid-template-columns: 1fr;
    }
    .mini-switch {
      min-height: 40px;
      width: 100%;
      text-align: left;
    }
    .step-btn {
      grid-template-columns: 36px 1fr;
      padding: 14px 12px;
    }
    .step-tag {
      grid-column: 2;
      justify-self: start;
      margin-top: 4px;
    }
    .carimbo-grid {
      grid-template-columns: 1fr;
      padding: 18px 14px;
    }
    .carimbo-spec {
      border-left: 0;
      border-top: 1px solid rgba(242, 235, 217, 0.2);
      padding-left: 0;
      padding-top: 12px;
    }
    .carimbo-cta .btn {
      width: 100%;
      min-height: 46px;
    }
  }
</style>
