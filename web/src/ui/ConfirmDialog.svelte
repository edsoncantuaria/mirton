<script lang="ts">
  import { modalLayer } from "../layers";

  let {
    msg,
    t,
    onclose,
    onconfirm,
  }: {
    msg: string;
    t: (s: string) => string;
    onclose: () => void;
    onconfirm: () => Promise<void>;
  } = $props();
  let busy = $state(false);
  let error = $state("");

  function requestClose() {
    if (!busy) onclose();
  }

  async function confirm() {
    if (busy) return;
    busy = true;
    error = "";
    try {
      await onconfirm();
      onclose();
    } catch (err) {
      error =
        err instanceof Error ? err.message : t("Algo falhou aqui dentro.");
    } finally {
      busy = false;
    }
  }
</script>

<div
  class="overlay confirm-overlay"
  role="presentation"
  onclick={(event) => event.target === event.currentTarget && requestClose()}
>
  <div
    class="modal confirm"
    role="alertdialog"
    aria-modal="true"
    aria-label={msg}
    tabindex="-1"
    use:modalLayer={requestClose}
  >
    <div class="modal-body">
      <h2>{msg}</h2>
      {#if error}<p class="form-error" role="alert">{error}</p>{/if}
    </div>
    <div class="modal-foot">
      <button
        type="button"
        class="btn btn-ghost"
        disabled={busy}
        onclick={requestClose}
      >
        {t("Voltar")}
      </button>
      <button
        type="button"
        class="btn btn-primary"
        disabled={busy}
        aria-busy={busy}
        onclick={confirm}
      >
        {busy ? t("Um momento…") : t("Confirmar")}
      </button>
    </div>
  </div>
</div>

<style>
  .confirm-overlay {
    z-index: 130;
  }
  .confirm {
    width: min(520px, 100%);
    padding: 18px;
  }
  .confirm h2 {
    font-size: 15px;
    font-weight: 500;
    line-height: 1.45;
  }
</style>
