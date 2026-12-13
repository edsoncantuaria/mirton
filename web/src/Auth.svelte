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
        message = t("Senha trocada. Eu entro com a nova senha.");
        current = "login";
      }
    } catch (err) {
      error =
        err instanceof Error ? err.message : t("Eu tropecei aqui dentro.");
    } finally {
      busy = false;
    }
  }
  const titles: Record<string, string> = {
    login: "Eu entro na minha imobiliária",
    register: "Eu crio a minha conta",
    forgot: "Eu recupero a minha senha",
    reset: "Eu defino a minha nova senha",
  };
</script>

<div class="auth">
  <button class="btn-link back" onclick={onBack}>← {t("Eu volto")}</button>
  <form class="card" onsubmit={submit}>
    <div class="brand"><Logo size={26} /><strong>Alvra</strong></div>
    <h1>{t(titles[current])}</h1>
    {#if current === "register"}
      <label
        ><span>{t("Meu nome")}</span><input
          class="input"
          bind:value={name}
          autocomplete="name"
          required
        /></label
      >
      <label
        ><span>{t("Nome da minha imobiliária")}</span><input
          class="input"
          bind:value={companyName}
          autocomplete="organization"
          required
        /></label
      >
    {/if}
    {#if current !== "reset"}
      <label
        ><span>{t("Meu e-mail")}</span><input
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
        <span
          >{current === "reset"
            ? t("Minha nova senha")
            : t("Minha senha")}</span
        >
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
    <button class="btn btn-primary submit" type="submit" disabled={busy}>
      {busy
        ? t("Um momento…")
        : current === "register"
          ? t("Eu crio a minha conta")
          : current === "forgot"
            ? t("Eu recebo o link")
            : current === "reset"
              ? t("Eu troco a senha")
              : t("Eu entro")}
    </button>
    <div class="links">
      {#if current === "login"}
        <button
          type="button"
          class="btn-link"
          onclick={() => (current = "register")}
          >{t("Eu ainda não tenho conta")}</button
        >
        <button
          type="button"
          class="btn-link"
          onclick={() => (current = "forgot")}
          >{t("Eu esqueci a minha senha")}</button
        >
      {:else if current !== "reset"}
        <button
          type="button"
          class="btn-link"
          onclick={() => (current = "login")}>{t("Eu já tenho conta")}</button
        >
      {/if}
    </div>
  </form>
</div>

<style>
  .auth {
    min-height: 100vh;
    display: grid;
    place-items: start center;
    padding: 40px 16px;
    background: var(--bg);
  }
  .back {
    justify-self: start;
    margin-bottom: 16px;
  }
  .card {
    width: min(400px, 100%);
    background: var(--surface);
    border: 1px solid var(--border);
    border-top: 2px solid var(--accent);
    border-radius: 6px;
    padding: 24px;
    display: grid;
    gap: 14px;
  }
  .brand {
    display: flex;
    align-items: center;
    gap: 8px;
    font-size: 17px;
  }
  h1 {
    font-size: 17px;
  }
  .submit {
    justify-content: center;
    height: 36px;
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
