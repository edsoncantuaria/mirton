<script lang="ts">
  import { post } from "./api";
  import type { Me } from "./types";
  import Logo from "./ui/Logo.svelte";

  let {
    mode,
    resetToken,
    t,
    onDone,
    onBack,
  }: {
    mode: "login" | "register" | "forgot" | "reset";
    resetToken: string;
    t: (s: string) => string;
    onDone: (me: Me) => void;
    onBack: () => void;
  } = $props();

  // svelte-ignore state_referenced_locally
  let current = $state(mode);
  let name = $state("");
  let companyName = $state("");
  let email = $state("");
  let password = $state("");
  let busy = $state(false);
  let error = $state("");
  let message = $state("");

  async function submit(event: Event) {
    event.preventDefault();
    busy = true;
    error = "";
    message = "";
    try {
      if (current === "register") {
        onDone(
          await post<Me>("/api/auth/register", {
            name,
            companyName,
            email,
            password,
          }),
        );
      } else if (current === "login") {
        onDone(await post<Me>("/api/auth/login", { email, password }));
      } else if (current === "forgot") {
        const result = await post<{ message: string }>("/api/auth/forgot", {
          email,
        });
        message = result.message;
      } else {
        await post("/api/auth/reset", { token: resetToken, password });
        message = t("Senha trocada. Entre com a nova senha.");
        current = "login";
      }
    } catch (err) {
      error =
        err instanceof Error ? err.message : t("Algo falhou aqui dentro.");
    } finally {
      busy = false;
    }
  }
  const titles: Record<string, string> = {
    login: "Entrar na imobiliária",
    register: "Criar conta",
    forgot: "Recuperar senha",
    reset: "Definir nova senha",
  };
</script>

<div class="auth">
  <button class="back-btn" onclick={onBack}>← {t("Voltar")}</button>
  <form class="card" onsubmit={submit}>
    <div class="card-top">
      <div class="brand">
        <Logo size={26} variant="light" /><strong>ALVRA</strong>
      </div>
      <span class="sheet-ref">{t("Planta da carteira")}</span>
    </div>
    <h1>{t(titles[current])}</h1>
    {#if current === "register"}
      <label
        ><span>{t("Nome")}</span><input
          class="input"
          bind:value={name}
          autocomplete="name"
          required
        /></label
      >
      <label
        ><span>{t("Nome da imobiliária")}</span><input
          class="input"
          bind:value={companyName}
          autocomplete="organization"
          required
        /></label
      >
    {/if}
    {#if current !== "reset"}
      <label
        ><span>{t("E-mail")}</span><input
          class="input"
          type="email"
          bind:value={email}
          autocomplete="email"
          required
        /></label
      >
    {/if}
    {#if current !== "forgot"}
      <label>
        <span>{current === "reset" ? t("Nova senha") : t("Senha")}</span>
        <input
          class="input"
          type="password"
          bind:value={password}
          autocomplete={current === "login"
            ? "current-password"
            : "new-password"}
          required
        />
        {#if current !== "login"}<small>{t("Pelo menos 8 caracteres.")}</small
          >{/if}
      </label>
    {/if}
    {#if error}<p class="form-error" role="alert">{error}</p>{/if}
    {#if message}<p class="ok-msg" role="status">{message}</p>{/if}
    <button class="btn btn-cta submit" type="submit" disabled={busy}>
      {busy
        ? t("Um momento…")
        : current === "register"
          ? t("Criar conta")
          : current === "forgot"
            ? t("Receber o link")
            : current === "reset"
              ? t("Trocar a senha")
              : t("Entrar")}
    </button>
    <div class="links">
      {#if current === "login"}
        <button
          type="button"
          class="btn-link"
          onclick={() => (current = "register")}>{t("Ainda sem conta")}</button
        >
        <button
          type="button"
          class="btn-link"
          onclick={() => (current = "forgot")}>{t("Recuperar senha")}</button
        >
      {:else if current !== "reset"}
        <button
          type="button"
          class="btn-link"
          onclick={() => (current = "login")}>{t("Já tem conta?")}</button
        >
      {/if}
    </div>
  </form>
</div>

<style>
  .auth {
    min-height: 100vh;
    display: grid;
    grid-template-rows: auto 1fr;
    justify-items: center;
    align-items: start;
    padding: 32px 16px 48px;
    background-color: var(--petrol);
    background-image:
      linear-gradient(rgba(242, 235, 217, 0.06) 1px, transparent 1px),
      linear-gradient(90deg, rgba(242, 235, 217, 0.06) 1px, transparent 1px);
    background-size: 32px 32px;
  }
  .back-btn {
    justify-self: start;
    margin-bottom: 18px;
    min-height: 40px;
    padding: 6px 10px;
    border: 1px solid rgba(242, 235, 217, 0.28);
    border-radius: 4px;
    background: rgba(5, 40, 39, 0.5);
    color: var(--ivory);
    font-weight: 600;
    cursor: pointer;
  }
  .back-btn:hover {
    border-color: var(--ivory);
  }
  .card {
    width: min(416px, 100%);
    background: var(--surface);
    border: 1px solid var(--border);
    border-top: 3px solid var(--orange);
    border-radius: 4px;
    padding: 24px;
    display: grid;
    gap: 14px;
    box-shadow: 0 24px 48px rgba(4, 24, 23, 0.42);
  }
  .card-top {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 8px;
    padding-bottom: 10px;
    border-bottom: 1px solid var(--border);
  }
  .brand {
    display: flex;
    align-items: center;
    gap: 8px;
    font-size: 16px;
    letter-spacing: 0.06em;
    color: var(--petrol);
  }
  .sheet-ref {
    font-size: 10px;
    font-weight: 700;
    letter-spacing: 0.12em;
    text-transform: uppercase;
    color: var(--muted);
  }
  h1 {
    font-size: 20px;
    color: var(--petrol);
  }
  .submit {
    justify-content: center;
    height: 40px;
  }
  .links {
    display: flex;
    justify-content: space-between;
    gap: 8px;
    flex-wrap: wrap;
  }
  .ok-msg {
    color: var(--ok);
    margin: 0;
  }
</style>
