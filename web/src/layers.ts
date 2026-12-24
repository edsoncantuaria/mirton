import type { Action } from "svelte/action";

/** Pilha de camadas abertas: Esc fecha somente a de cima. */
interface Layer {
  id: number;
  onEscape: () => void;
}

const layers: Layer[] = [];
let layerSeq = 0;
let listening = false;

function handleKeydown(event: KeyboardEvent) {
  if (event.key !== "Escape") return;
  const top = layers[layers.length - 1];
  if (!top) return;
  event.preventDefault();
  event.stopPropagation();
  top.onEscape();
}

export function pushLayer(onEscape: () => void): () => void {
  if (!listening && typeof window !== "undefined") {
    window.addEventListener("keydown", handleKeydown, true);
    listening = true;
  }
  const id = ++layerSeq;
  layers.push({ id, onEscape });
  let released = false;
  return () => {
    if (released) return;
    released = true;
    const index = layers.findIndex((layer) => layer.id === id);
    if (index >= 0) layers.splice(index, 1);
  };
}

/** Trava a rolagem do fundo enquanto houver modal/drawer aberto. */
let locks = 0;

export function lockScroll(): () => void {
  if (typeof document === "undefined") return () => {};
  if (locks === 0) document.documentElement.classList.add("scroll-locked");
  locks += 1;
  let released = false;
  return () => {
    if (released) return;
    released = true;
    locks = Math.max(0, locks - 1);
    if (locks === 0) document.documentElement.classList.remove("scroll-locked");
  };
}

const FOCUSABLE =
  'a[href], button:not([disabled]), input:not([disabled]):not([type="hidden"]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

function focusables(root: HTMLElement): HTMLElement[] {
  return Array.from(root.querySelectorAll<HTMLElement>(FOCUSABLE)).filter(
    (el) =>
      !el.hasAttribute("inert") &&
      el.getAttribute("aria-hidden") !== "true" &&
      el.getClientRects().length > 0,
  );
}

/** Só empilha Esc (menus, seletores, calendários, bandeiras). */
export const escapeLayer: Action<HTMLElement, () => void> = (
  _node,
  onEscape,
) => {
  const release = pushLayer(onEscape);
  return { destroy: release };
};

/**
 * Modal/drawer: empilha Esc, trava rolagem do fundo, prende o foco e devolve
 * o foco ao elemento que abriu ao fechar.
 */
export const modalLayer: Action<HTMLElement, () => void> = (node, onEscape) => {
  const releaseLayer = pushLayer(onEscape);
  const releaseScroll = lockScroll();
  const previous =
    document.activeElement instanceof HTMLElement
      ? document.activeElement
      : null;
  const onKeydown = (event: KeyboardEvent) => {
    if (event.key !== "Tab") return;
    const items = focusables(node);
    if (items.length === 0) {
      event.preventDefault();
      node.focus({ preventScroll: true });
      return;
    }
    const first = items[0];
    const last = items[items.length - 1];
    const active = document.activeElement;
    if (event.shiftKey) {
      if (active === first || active === node || !node.contains(active)) {
        event.preventDefault();
        last.focus();
      }
    } else if (active === last || !node.contains(active)) {
      event.preventDefault();
      first.focus();
    }
  };
  node.addEventListener("keydown", onKeydown);
  queueMicrotask(() => {
    if (node.isConnected) node.focus({ preventScroll: true });
  });
  return {
    destroy() {
      node.removeEventListener("keydown", onKeydown);
      releaseLayer();
      releaseScroll();
      queueMicrotask(() => {
        if (previous && previous.isConnected) {
          previous.focus({ preventScroll: true });
        }
      });
    },
  };
};
