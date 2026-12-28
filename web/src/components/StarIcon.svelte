<script lang="ts">
  import { starName } from '../lib/game-data';

  let { star }: { star: string } = $props();

  /** Astronomical symbols, drawn so they look the same on every device. */
  const GLYPHS: Record<string, string> = {
    Sun: 'M12 4a8 8 0 1 0 0 16a8 8 0 1 0 0-16zM12 11.2a.8.8 0 1 0 0 1.6a.8.8 0 1 0 0-1.6z',
    Moon: 'M16.5 3.6a9 9 0 1 0 0 16.8a10.6 10.6 0 0 1 0-16.8z',
    Mercury: 'M7.4 2.5a4.6 4 0 0 0 9.2 0M12 6.5a4.3 4.3 0 1 0 0 8.6a4.3 4.3 0 1 0 0-8.6zM12 15.1v6.6M8.8 18.5h6.4',
    Venus: 'M12 3a5.2 5.2 0 1 0 0 10.4a5.2 5.2 0 1 0 0-10.4zM12 13.4v8M8.3 17.6h7.4',
    Mars: 'M10 8.6a5.7 5.7 0 1 0 0 11.4a5.7 5.7 0 1 0 0-11.4zM14.2 10L20 4.2M14.8 4H20v5.2',
    Jupiter: 'M5.5 7.2a4 4 0 1 1 7.4 2.2C11.4 12 8.6 14.3 5 15.6h14.5M16.2 4v17',
    Saturn: 'M9 2.5v13.2M5.6 5.8h7.2M9 11.6c1.9-3 7.6-2.6 7.6 1.2c0 3.4-3.4 4.2-3.2 6.8c.2 2 2.4 2.2 3.6.9',
    Uranus: 'M6 3v10M18 3v10M6 8h12M12 3v11.6M12 14.6a3 3 0 1 0 0 6a3 3 0 1 0 0-6z',
    Neptune: 'M5 4v3.6a7 7 0 0 0 14 0V4M12 3v18.4M8.4 17.8h7.2M3.4 5.8L5 3.6l1.6 2.2M17.4 5.8L19 3.6l1.6 2.2M10.4 5L12 2.8L13.6 5',
    Pluto: 'M8 20.6V3.6h5a4.3 4.3 0 0 1 0 8.6H8M8 20.6h9',
  };
</script>

<svg viewBox="0 0 24 24" role="img" aria-label={starName(star)}><path d={GLYPHS[star]} /></svg>

<style>
  svg {
    display: inline-block;
    width: 1.25em;
    height: 1.25em;
    vertical-align: -0.28em;
    fill: none;
    stroke: currentColor;
    stroke-width: 2.1;
    stroke-linecap: round;
    stroke-linejoin: round;
  }
</style>
