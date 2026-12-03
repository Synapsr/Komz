<script lang="ts">
  import { onDestroy, onMount } from "svelte";
  import { mountKomzSky, type KomzSkyController } from "@design-sky/komz-sky";
  import heroDarkUrl from "@design-sky/frames/komz-sky-hero-desktop-dark.png";
  import heroLightUrl from "@design-sky/frames/komz-sky-hero-desktop-light.png";
  import haloDarkUrl from "@design-sky/frames/komz-sky-halo-dark.png";
  import haloLightUrl from "@design-sky/frames/komz-sky-halo-light.png";

  interface Props {
    theme?: "light" | "dark" | "auto";
    variant?: "hero" | "halo";
    intensity?: number;
    grain?: number;
    paused?: boolean;
    class?: string;
  }

  let {
    theme = "auto",
    variant = "hero",
    intensity = 0,
    grain = 0.052,
    paused = false,
    class: className = "",
  }: Props = $props();

  let canvasEl: HTMLCanvasElement | null = null;
  let controller: KomzSkyController | null = null;
  let systemDark = $state(false);

  let effectiveDark = $derived(theme === "dark" || (theme === "auto" && systemDark));

  let fallbackUrl = $derived(
    variant === "halo"
      ? effectiveDark
        ? haloDarkUrl
        : haloLightUrl
      : effectiveDark
        ? heroDarkUrl
        : heroLightUrl,
  );

  onMount(() => {
    const mq =
      typeof window !== "undefined" && typeof window.matchMedia === "function"
        ? window.matchMedia("(prefers-color-scheme: dark)")
        : null;
    if (mq) {
      systemDark = mq.matches;
      const onChange = (e: MediaQueryListEvent) => {
        systemDark = e.matches;
      };
      mq.addEventListener?.("change", onChange);
      onDestroy(() => mq.removeEventListener?.("change", onChange));
    }

    if (!canvasEl) return;
    controller = mountKomzSky(canvasEl, {
      theme,
      vignette: variant === "halo" ? 1.0 : 0.0,
      intensity,
      grain,
      maxFps: 30,
      fallbackImageUrl: fallbackUrl,
    });
    if (paused) {
      controller.setPaused(true);
    }
  });

  $effect(() => {
    controller?.setTheme(theme);
    if (canvasEl && canvasEl.style.backgroundImage) {
      canvasEl.style.backgroundImage = `url("${fallbackUrl}")`;
    }
  });

  $effect(() => {
    controller?.setIntensity(intensity);
  });

  $effect(() => {
    controller?.setPaused(paused);
  });

  onDestroy(() => {
    controller?.destroy();
    controller = null;
  });
</script>

<canvas
  bind:this={canvasEl}
  class={`komz-sky-canvas ${variant} ${className}`}
  aria-hidden="true"
></canvas>

<style>
  .komz-sky-canvas {
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
    display: block;
    pointer-events: none;
  }

  .komz-sky-canvas.halo {
    border-radius: var(--komz-radius-full);
  }
</style>
