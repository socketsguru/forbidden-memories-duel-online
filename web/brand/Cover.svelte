<script lang="ts">
  import Portrait from '../src/components/Portrait.svelte';
  import { paintBlaze } from '../src/lib/blaze';

  function fire(canvas: HTMLCanvasElement) {
    const { width, height } = canvas;
    const ctx = canvas.getContext('2d')!;
    for (const [progress, seed] of [[0.32, 7], [0.42, 21]]) {
      const flames = paintBlaze(width, height, { mode: 'ball', progress, seconds: 0.5, seed, force: 1 });
      if (flames) ctx.drawImage(flames, 0, 0);
    }
  }
</script>

<main>
  <div class="ground"></div>
  <canvas width="760" height="760" use:fire></canvas>
  <div class="face left"><Portrait who="yami" still /></div>
  <div class="face right"><Portrait who="dragons" still /></div>
  <img class="puzzle" src="/favicon.svg" alt="" />
  <h1>FORBIDDEN MEMORIES<b>ONLINE</b></h1>
</main>

<style>
  main {
    position: fixed;
    inset: 0;
    width: 1200px;
    height: 630px;
    overflow: hidden;
    background: #0d0914;
  }
  .ground {
    position: absolute;
    inset: 0;
    background:
      linear-gradient(rgba(13, 9, 20, 0.35), rgba(13, 9, 20, 0.2) 45%, #0d0914 88%),
      url(../media/terrain/normal.webp) center / 700px;
  }
  canvas {
    position: absolute;
    left: 220px;
    top: -170px;
    mix-blend-mode: screen;
  }
  .face {
    position: absolute;
    top: 46px;
    width: 360px;
    height: 360px;
    border: 7px solid var(--gold);
    border-radius: 50%;
    overflow: hidden;
    box-shadow: 0 0 70px rgba(255, 150, 40, 0.55);
  }
  .left {
    left: 70px;
  }
  .right {
    right: 70px;
    transform: scaleX(-1);
  }
  .puzzle {
    position: absolute;
    left: 515px;
    top: 140px;
    width: 170px;
    border-radius: 36px;
    box-shadow: 0 14px 50px rgba(0, 0, 0, 0.7);
  }
  h1 {
    position: absolute;
    inset: auto 0 34px;
    margin: 0;
    color: #ffe9a3;
    font: 900 82px/0.98 Georgia, serif;
    letter-spacing: 0.01em;
    text-align: center;
    text-shadow: 0 5px 0 #4a2a06, 0 10px 34px #000;
  }
  h1 b {
    display: block;
    color: #fff;
    font-size: 56px;
    letter-spacing: 0.42em;
    text-indent: 0.42em;
  }
</style>
