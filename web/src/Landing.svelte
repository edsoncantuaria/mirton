<script lang="ts">
  import { ArrowRight } from "lucide-svelte";
  import Gallery from "./landing/Gallery.svelte";
  import KeyBoard from "./landing/KeyBoard.svelte";
  import Plans from "./landing/Plans.svelte";
  import Proof from "./landing/Proof.svelte";
  import Strip from "./landing/Strip.svelte";
  import LanguagePicker from "./ui/LanguagePicker.svelte";
  import Logo from "./ui/Logo.svelte";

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
</script>

<div class="landing">
  <header class="top">
    <Logo size={20} />
    <nav aria-label={t("Navegação")}>
      <a href="#percurso">{t("Percurso")}</a>
      <a href="#prova">{t("Prova")}</a>
      <a href="#planos">{t("Planos")}</a>
    </nav>
    <div class="top-actions">
      <LanguagePicker value={locale} label={t("Idioma")} onchange={setLocale} />
      <button class="btn" onclick={() => onEnter("login")}>{t("Entrar")}</button
      >
    </div>
  </header>

  <main>
    <section class="hero">
      <p class="wordmark" aria-hidden="true">MIRTON</p>
      <div class="hero-grid">
        <div class="copy">
          <h1>{t("Imobiliária sem planilha.")}</h1>
          <p class="support">
            {t("Da captação ao repasse, cada etapa da locação no mesmo lugar.")}
          </p>
          <div class="cta-row">
            <button
              class="btn btn-primary btn-lg"
              onclick={() => onEnter("register")}
              >{t("Abrir carteira de imóveis")}</button
            >
            <a class="btn-text" href="#prova"
              >{t("Ver a prova")}<ArrowRight size={14} aria-hidden="true" /></a
            >
          </div>
        </div>
        <figure class="piece">
          <svg
            viewBox="0 0 640 400"
            preserveAspectRatio="xMidYMid slice"
            role="img"
            aria-label={t("Fachada de edifício residencial")}
          >
            <rect width="640" height="400" fill="#f5f1ec" />
            <rect y="352" width="640" height="48" fill="#e3dad0" />
            <rect
              x="150"
              y="48"
              width="340"
              height="304"
              fill="#fff"
              stroke="#211a16"
              stroke-width="1.2"
            />
            <rect x="150" y="48" width="340" height="22" fill="#211a16" />
            {#each [0, 1, 2] as row (row)}
              {#each [0, 1, 2, 3] as col (col)}
                <rect
                  x={176 + col * 76}
                  y={96 + row * 76}
                  width="44"
                  height="52"
                  fill="#e3dad0"
                  stroke="#211a16"
                  stroke-width="1"
                />
                <line
                  x1={176 + col * 76}
                  y1={122 + row * 76}
                  x2={220 + col * 76}
                  y2={122 + row * 76}
                  stroke="#211a16"
                  stroke-width="0.8"
                />
              {/each}
            {/each}
            <rect x="290" y="268" width="60" height="84" fill="#b75928" />
            <circle cx="338" cy="312" r="2.4" fill="#fff" />
            <line
              x1="130"
              y1="352"
              x2="510"
              y2="352"
              stroke="#211a16"
              stroke-width="1.2"
            />
          </svg>
          <figcaption>
            <b>AP-101</b>
            {t("Apartamento 2 quartos")} · Vila Mariana
            <span class="muted">{t("Dados de demonstração")}</span>
          </figcaption>
        </figure>
      </div>
    </section>
    <KeyBoard {t} />
    <Strip />
    <Proof {t} />
    <Gallery {t} />
    <Plans {t} {onEnter} />
  </main>

  <footer>
    <Logo size={18} />
    <span class="muted"
      >{t("Imobiliária e locação, da captação ao repasse.")}</span
    >
    <button class="btn-text" onclick={() => onEnter("register")}
      >{t("Abrir carteira de imóveis")}<ArrowRight
        size={14}
        aria-hidden="true"
      /></button
    >
  </footer>
</div>

<style>
  .landing {
    min-height: 100vh;
    background: var(--bg);
    overflow-x: clip;
  }
  .top {
    position: sticky;
    top: 0;
    z-index: 30;
    display: grid;
    grid-template-columns: auto 1fr auto;
    align-items: center;
    gap: 24px;
    height: 60px;
    padding: 0 32px;
    background: color-mix(in srgb, var(--surface) 94%, transparent);
    border-bottom: 1px solid var(--border);
    backdrop-filter: blur(6px);
  }
  .top nav {
    display: flex;
    gap: 24px;
    justify-content: center;
  }
  .top nav a {
    color: var(--muted);
    text-decoration: none;
    font-weight: 500;
    padding: 6px 0;
    border-bottom: 1px solid transparent;
  }
  .top nav a:hover {
    color: var(--text);
    border-bottom-color: var(--accent);
  }
  .top-actions {
    display: flex;
    align-items: center;
    gap: 8px;
  }
  main {
    width: min(1280px, 100%);
    margin: 0 auto;
    padding: 0 32px;
  }
  .hero {
    padding: 36px 0 24px;
  }
  .wordmark {
    margin: 0 0 8px -0.04em;
    font-family: var(--font-display);
    font-weight: 300;
    font-size: clamp(64px, 15vw, 214px);
    line-height: 0.88;
    letter-spacing: -0.055em;
    color: var(--text);
    animation: hang 800ms cubic-bezier(0.22, 1, 0.36, 1) both;
  }
  .hero-grid {
    display: grid;
    grid-template-columns: minmax(0, 5fr) minmax(0, 7fr);
    gap: 48px;
    align-items: end;
    margin-top: 28px;
  }
  h1 {
    font-weight: 500;
    font-size: clamp(24px, 2.6vw, 34px);
    line-height: 1.12;
  }
  .support {
    color: var(--muted);
    font-size: 15px;
    margin: 14px 0 26px;
    max-width: 38ch;
  }
  .cta-row {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 14px 22px;
  }
  .btn-lg {
    height: 44px;
    padding: 0 20px;
  }
  .piece {
    margin: 0;
    animation: hang 900ms 160ms cubic-bezier(0.22, 1, 0.36, 1) both;
  }
  .piece svg {
    display: block;
    width: 100%;
    aspect-ratio: 16 / 9;
    height: auto;
    border: 1px solid var(--border);
    box-shadow: 0 0 0 8px var(--surface-alt);
  }
  figcaption {
    display: flex;
    flex-wrap: wrap;
    gap: 6px 12px;
    margin-top: 22px;
    font-size: 13px;
  }
  figcaption b {
    color: var(--accent);
  }
  @keyframes hang {
    from {
      opacity: 0;
      transform: translateY(22px);
    }
    to {
      opacity: 1;
      transform: none;
    }
  }
  footer {
    display: flex;
    align-items: center;
    gap: 14px 24px;
    flex-wrap: wrap;
    padding: 24px 32px;
    border-top: 1px solid var(--border);
    background: var(--surface-alt);
  }
  footer .btn-text {
    margin-left: auto;
  }
  @media (max-width: 860px) {
    .top {
      grid-template-columns: auto 1fr;
      padding: 0 14px;
    }
    .top nav {
      display: none;
    }
    .top-actions {
      justify-self: end;
    }
    main {
      padding: 0 16px;
    }
    .hero {
      padding-top: 32px;
    }
    .hero-grid {
      grid-template-columns: 1fr;
      gap: 32px;
    }
    footer {
      padding: 20px 16px;
    }
    footer .btn-text {
      margin-left: 0;
    }
  }
</style>
