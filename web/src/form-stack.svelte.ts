import type { FormSpec } from "./types";

interface StackItem {
  id: number;
  spec: FormSpec;
  resolve?: (value: string | undefined) => void;
}

/** Pilha de modais de formulário: um cadastro aninhado abre por cima do atual. */
export function createFormStack() {
  let items = $state<StackItem[]>([]);
  let seq = 0;

  function open(spec: FormSpec): Promise<string | void> {
    return new Promise((resolve) => {
      items = [...items, { id: ++seq, spec, resolve }];
    });
  }

  async function submitTop(values: Record<string, string | number>) {
    const top = items[items.length - 1];
    if (!top) return;
    const result = await top.spec.submit(values);
    items = items.slice(0, -1);
    top.resolve?.(typeof result === "string" ? result : undefined);
  }

  function closeTop() {
    const top = items[items.length - 1];
    if (!top) return;
    items = items.slice(0, -1);
    top.resolve?.(undefined);
  }

  return {
    get items() {
      return items;
    },
    open,
    submitTop,
    closeTop,
  };
}

export type FormStack = ReturnType<typeof createFormStack>;
