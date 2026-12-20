/** Dispara `onChange(true)` uma vez quando o elemento entra na tela. */
export function reveal(
  node: HTMLElement,
  onChange?: (visible: boolean) => void,
) {
  const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
  if (typeof IntersectionObserver === "undefined" || reduced) {
    onChange?.(true);
    return;
  }
  node.classList.add("hung-pending");
  const observer = new IntersectionObserver(
    (entries) => {
      if (!entries.some((e) => e.isIntersecting)) return;
      node.classList.remove("hung-pending");
      onChange?.(true);
      observer.disconnect();
    },
    { threshold: 0.2 },
  );
  observer.observe(node);
  return { destroy: () => observer.disconnect() };
}
