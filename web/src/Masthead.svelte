<script lang="ts">
  import { Ellipsis, Plus, Search } from "lucide-svelte";
  import { tick } from "svelte";
  import { pushLayer } from "./layers";
  import { onlyDigits } from "./masks";
  import { CTA, MORE_NAV, PRIMARY_NAV, type Section } from "./nav";
  import type { Data, Me } from "./types";
  import LanguagePicker from "./ui/LanguagePicker.svelte";
  import Logo from "./ui/Logo.svelte";

  let {
    section = $bindable(),
    t,
    me,
    data,
    locale,
    setLocale,
    onCta,
    onCompany,
    onLogout,
    onPick = (next, _term) => (section = next),
  }: {
    section: Section;
    t: (s: string) => string;
    me: Me;
    data: Data;
    locale: string;
    setLocale: (l: string) => void;
    onCta: () => void;
    onCompany: () => void;
    onLogout: () => void;
    onPick?: (section: Section, term: string) => void;
  } = $props();

  let menu = $state<"more" | "account" | null>(null);
  let query = $state("");
  let searchOpen = $state(false);
  let searchInput: HTMLInputElement | undefined = $state();
  const cta = $derived(CTA[section]);
  const trimmed = $derived(query.trim());
  const results = $derived.by(() => {
    const q = trimmed.toLowerCase();
    if (q.length < 2) return [];
    const digits = onlyDigits(q);
    const out: { label: string; section: Section }[] = [];
    for (const row of data.properties)
      if (
        `${row.code} ${row.title} ${row.neighborhood} ${row.city} ${row.zip ?? ""}`
          .toLowerCase()
          .includes(q) ||
        (digits.length >= 2 &&
          onlyDigits(String(row.zip ?? "")).includes(digits))
      )
        out.push({
          label: `${row.code} · ${row.title}`,
          section: "properties",
        });
    for (const row of data.people)
      if (
        `${row.name} ${row.email} ${row.phone ?? ""} ${row.document ?? ""}`
          .toLowerCase()
          .includes(q) ||
        (digits.length >= 2 &&
          (onlyDigits(String(row.phone ?? "")).includes(digits) ||
            onlyDigits(String(row.document ?? "")).includes(digits)))
      )
        out.push({ label: String(row.name), section: "people" });
    for (const row of data.contracts)
      if (
        `${row.propertyCode ?? ""} ${row.propertyTitle ?? ""} ${row.tenantName ?? ""}`
          .toLowerCase()
          .includes(q)
      )
        out.push({
          label: `${row.propertyCode ?? ""} · ${row.tenantName ?? ""}`,
          section: "contracts",
        });
    return out.slice(0, 8);
  });
  function go(next: Section) {
    section = next;
    menu = null;
  }
  function pickResult(result: { label: string; section: Section }) {
    onPick(result.section, trimmed);
    query = "";
    searchOpen = false;
  }
  function openSearch() {
    searchOpen = !searchOpen;
    if (searchOpen) tick().then(() => searchInput?.focus());
  }

  $effect(() => {
    if (!menu) return;
    const off = pushLayer(() => (menu = null));
    const onPointerDown = (event: PointerEvent) => {
      const target = event.target as HTMLElement | null;
      if (target?.closest(".pop-root")) return;
      menu = null;
    };
    document.addEventListener("pointerdown", onPointerDown, true);
    return () => {
      off();
      document.removeEventListener("pointerdown", onPointerDown, true);
    };
  });

  $effect(() => {
    if (!searchOpen) return;
    const off = pushLayer(() => (searchOpen = false));
    const onPointerDown = (event: PointerEvent) => {
      const target = event.target as HTMLElement | null;
      if (target?.closest(".mast-search")) return;
      searchOpen = false;
    };
    document.addEventListener("pointerdown", onPointerDown, true);
    return () => {
      off();
      document.removeEventListener("pointerdown", onPointerDown, true);
    };
  });
</script>

<header class="masthead">
  <div class="mast-search">
    <button
      class="icon-btn search-toggle"
      aria-label={t("Buscar imóvel, pessoa ou contrato")}
      aria-expanded={searchOpen}
      onclick={openSearch}><Search size={17} aria-hidden="true" /></button
    >
    <span class="global-search" class:open={searchOpen}>
      <Search size={14} aria-hidden="true" />
      <input
        bind:this={searchInput}
        class="input"
        type="search"
        placeholder={t("Buscar imóvel, pessoa ou contrato")}
        aria-label={t("Buscar imóvel, pessoa ou contrato")}
        bind:value={query}
      />
      {#if trimmed.length >= 2}
        {#if results.length}
          <span
            class="pop pop-left"
            role="listbox"
            aria-label={t("Resultados")}
          >
            {#each results as result (result.label + result.section)}
              <button
                type="button"
                role="option"
                aria-selected="false"
                onclick={() => pickResult(result)}>{result.label}</button
              >
            {/each}
          </span>
        {:else}
          <span class="pop pop-left search-empty" role="status">
            {t("Nenhum resultado.")}
          </span>
        {/if}
      {/if}
    </span>
  </div>
  <button class="brand" aria-label="Mirton" onclick={() => go("home")}>
    <Logo size={20} />
  </button>
  <div class="tools">
    {#if cta}
      <button class="btn btn-primary cta" onclick={onCta} aria-label={t(cta)}>
        <Plus size={15} aria-hidden="true" /><span>{t(cta)}</span>
      </button>
    {/if}
    <span class="locale"
      ><LanguagePicker
        value={locale}
        label={t("Idioma")}
        onchange={setLocale}
      /></span
    >
    <span class="pop-root">
      <button
        class="btn btn-ghost acct"
        aria-haspopup="menu"
        aria-expanded={menu === "account"}
        aria-label={t("Conta")}
        onclick={() => (menu = menu === "account" ? null : "account")}
        ><span class="user">{me.user.name}</span>
        <Ellipsis size={16} aria-hidden="true" /></button
      >
      {#if menu === "account"}
        <span class="pop" role="menu">
          <button
            role="menuitem"
            onclick={() => {
              menu = null;
              onCompany();
            }}>{t("Imobiliária")}</button
          >
          <button role="menuitem" onclick={() => go("plan")}
            >{t("Plano")}</button
          >
          <button role="menuitem" onclick={onLogout}>{t("Sair")}</button>
        </span>
      {/if}
    </span>
  </div>
  <nav class="dest" aria-label={t("Navegação")}>
    {#each PRIMARY_NAV as item (item.id)}
      <button
        class="dest-item"
        class:active={section === item.id}
        aria-current={section === item.id ? "page" : undefined}
        onclick={() => go(item.id)}>{t(item.label)}</button
      >
    {/each}
    <span class="pop-root">
      <button
        class="dest-item"
        class:active={MORE_NAV.some((n) => n.id === section)}
        aria-haspopup="menu"
        aria-expanded={menu === "more"}
        onclick={() => (menu = menu === "more" ? null : "more")}
        >{t("Mais")}</button
      >
      {#if menu === "more"}
        <span class="pop" role="menu">
          {#each MORE_NAV as item (item.id)}
            <button
              role="menuitem"
              class:active={section === item.id}
              onclick={() => go(item.id)}
            >
              <item.icon size={15} strokeWidth={1.75} aria-hidden="true" />
              {t(item.label)}
            </button>
          {/each}
        </span>
      {/if}
    </span>
  </nav>
</header>

<style>
  /* Masthead editorial em duas faixas: busca à esquerda, marca no centro,
     ações à direita e destinos centrados na faixa inferior. */
  .masthead {
    display: grid;
    grid-template-columns: minmax(0, 1fr) auto minmax(0, 1fr);
    grid-template-areas:
      "search brand tools"
      "nav nav nav";
    align-items: center;
    column-gap: 20px;
    padding: 12px 24px 0;
    background: var(--surface);
    border-bottom: 1px solid var(--border);
    position: sticky;
    top: 0;
    z-index: 40;
  }
  .mast-search {
    grid-area: search;
    display: flex;
    align-items: center;
    min-width: 0;
  }
  .brand {
    grid-area: brand;
    justify-self: center;
    border: 0;
    background: none;
    padding: 0;
    cursor: pointer;
  }
  .dest {
    grid-area: nav;
    display: flex;
    justify-content: center;
    gap: 2px;
    min-width: 0;
    margin: 10px -24px 0;
    padding: 0 24px;
    border-top: 1px solid var(--border);
  }
  .dest-item {
    position: relative;
    border: 0;
    background: none;
    padding: 12px 11px 11px;
    font-weight: 500;
    color: var(--muted);
    cursor: pointer;
    white-space: nowrap;
    background: none;
  }
  .dest-item::after {
    content: "";
    position: absolute;
    left: 11px;
    right: 11px;
    bottom: 0;
    height: 2px;
    background: var(--accent);
    transform: scaleX(0);
    transform-origin: left;
    transition: transform 220ms var(--ease-natural);
  }
  .dest-item:hover {
    color: var(--text);
  }
  .dest-item.active {
    color: var(--text);
    font-weight: 600;
  }
  .dest-item.active::after {
    transform: scaleX(1);
  }
  .pop-root {
    position: relative;
    display: inline-block;
  }
  .tools {
    grid-area: tools;
    justify-self: end;
    display: flex;
    align-items: center;
    gap: 10px;
  }
  .global-search {
    position: relative;
    width: clamp(200px, 22vw, 320px);
  }
  .global-search :global(svg) {
    position: absolute;
    left: 10px;
    top: 50%;
    transform: translateY(-50%);
    color: var(--muted);
    pointer-events: none;
  }
  .global-search .input {
    padding-left: 30px;
  }
  .search-toggle {
    display: none;
  }
  .cta {
    gap: 6px;
  }
  .acct {
    gap: 8px;
  }
  .pop {
    position: absolute;
    right: 0;
    top: calc(100% + 6px);
    z-index: 400;
    background: var(--surface);
    border: 1px solid var(--border);
    border-radius: var(--r);
    box-shadow: 0 6px 18px rgba(33, 26, 22, 0.12);
    padding: 4px;
    min-width: 200px;
    display: grid;
    transform-origin: top;
    animation: pop-settle 160ms var(--ease-natural);
  }
  .search-empty {
    padding: 10px;
    color: var(--muted);
    font-size: 12px;
    min-width: 260px;
  }
  /* Menu solto do gatilho assenta no quadro: opacity e translateY curtos */
  @keyframes pop-settle {
    from {
      opacity: 0;
      transform: translateY(-4px);
    }
    to {
      opacity: 1;
      transform: translateY(0);
    }
  }
  .pop-left {
    left: 0;
    right: auto;
    min-width: 260px;
  }
  .dest .pop {
    left: 0;
    right: auto;
    top: calc(100% + 2px);
  }
  .pop button {
    display: flex;
    align-items: center;
    gap: 8px;
    background: none;
    border: 0;
    text-align: left;
    padding: 8px 10px;
    border-radius: var(--r);
    min-height: 34px;
    color: var(--text);
    cursor: pointer;
  }
  .pop button:hover,
  .pop button.active {
    background: var(--surface-alt);
  }
  .pop button.active {
    font-weight: 600;
    box-shadow: inset 2px 0 0 var(--accent);
  }
  @media (max-width: 1180px) {
    .cta span {
      display: none;
    }
    .cta {
      width: 34px;
      padding: 0;
    }
    .user {
      display: none;
    }
  }
  @media (max-width: 960px) {
    .locale {
      display: none;
    }
  }
  @media (max-width: 720px) {
    .masthead {
      grid-template-columns: auto minmax(0, 1fr) auto;
      grid-template-areas: "search brand tools";
      padding: 6px 12px;
      column-gap: 8px;
    }
    .brand {
      justify-self: start;
    }
    .dest {
      display: none;
    }
    .tools {
      justify-self: end;
      gap: 6px;
    }
    .locale {
      display: block;
    }
    .search-toggle {
      display: inline-grid;
      min-width: 44px;
      min-height: 44px;
    }
    .global-search {
      display: none;
      position: absolute;
      left: 12px;
      right: 12px;
      top: calc(100% + 6px);
      width: auto;
      z-index: 50;
    }
    .global-search.open {
      display: block;
    }
    .cta,
    .acct {
      min-height: 44px;
      min-width: 44px;
    }
    .brand :global(strong) {
      display: none;
    }
  }
</style>
