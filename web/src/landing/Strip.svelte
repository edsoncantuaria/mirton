<script lang="ts">
  // Faixa de bairros: deriva devagar e acelera de forma contida com a rolagem.
  const PLACES = [
    "Vila Mariana",
    "Pinheiros",
    "Moema",
    "Tijuca",
    "Savassi",
    "Boa Viagem",
    "Moinhos de Vento",
    "Batel",
    "Ipanema",
    "Pituba",
  ];
  let track: HTMLElement | undefined = $state();

  $effect(() => {
    const el = track;
    if (!el || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let x = 0;
    let boost = 0;
    let lastY = scrollY;
    let raf = 0;
    const loop = () => {
      const dy = scrollY - lastY;
      lastY = scrollY;
      boost = boost * 0.9 + Math.max(-30, Math.min(30, dy)) * 0.1;
      x -= 0.35 + Math.abs(boost) * 0.5;
      const half = el.scrollWidth / 2;
      if (half > 0 && -x >= half) x += half;
      el.style.transform = `translate3d(${x}px,0,0)`;
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  });
</script>

<div class="strip" aria-hidden="true">
  <div class="track" bind:this={track}>
    {#each [0, 1] as copy (copy)}
      {#each PLACES as place (place + copy)}
        <span>{place}</span><i></i>
      {/each}
    {/each}
  </div>
</div>

<style>
  .strip {
    margin: 72px 0 0;
    border-block: 1px solid var(--border);
    overflow: hidden;
    padding: 18px 0;
  }
  .track {
    display: flex;
    align-items: center;
    gap: 28px;
    width: max-content;
    font-family: var(--font-display);
    font-weight: 300;
    font-size: clamp(28px, 5vw, 64px);
    letter-spacing: -0.03em;
    white-space: nowrap;
    will-change: transform;
  }
  i {
    width: 10px;
    height: 10px;
    background: var(--accent);
    clip-path: polygon(0 0, 100% 0, 100% 100%);
    flex: none;
  }
</style>
