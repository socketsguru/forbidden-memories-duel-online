<script lang="ts">
  import { RIVAL_PICTURES } from '../lib/media';
  import { PORTRAITS } from '../lib/portraits';

  export type Mood = 'calm' | 'thinking' | 'hurt' | 'happy' | 'beaten';

  /** A rival that breathes, blinks, and takes the blows. */
  let { who, mood = 'calm', still = false }: { who: string; mood?: Mood; still?: boolean } = $props();

  const face = $derived(PORTRAITS[who] ?? PORTRAITS.human);
  const uid = $props.id();

  const EYE_SHAPES = {
    sharp: 'M-6.2 .5C-3.5-3.6 2.5-4 6.2-1.8 5 2.4 1 3.6-2 3.1-4 2.7-5.4 1.8-6.2 .5z',
    round: 'M-6 .3C-4-5 3.5-5.3 6-.3 5 4-4.5 4.2-6 .3z',
    soft: 'M-6 .8C-3.5-4.2 3-4.6 6.4-2 5 2.8-3.6 4-6 .8z',
  };
  const LASHES = {
    sharp: 'M-6.8 .8C-3.5-4.2 2.5-4.6 7-2.2',
    round: 'M-6.4 0C-4-5.6 3.5-5.9 6.4-.6',
    soft: 'M-6.4 1C-3.5-5 3-5.4 8-3.2',
  };
  const BROWS = { sharp: 'M-6.5-7L6-9.6', round: 'M-6-8.6Q0-11.4 6-9', soft: 'M-6-8.2Q0-11 6.5-9.6' };
  const SMILES = {
    smirk: 'M44.5 64.5q5 1.8 10.5-1.6',
    grin: 'M43 62.5q7 2.6 14 0-2 5.6-7 5.6t-7-5.6z',
    calm: 'M45.5 64.3q4.5 1 9 0',
    lips: 'M45.5 63.8q2.3-1.5 4.5-.6 2.2-.9 4.5 .6-2 3-4.5 3t-4.5-3z',
  };
  const COLLARS = {
    high: ['M31 100l3-32 9 5 7 9 7-9 9-5 3 32z', 'M34 68l9 5 7 9-9 4zM66 68l-9 5-7 9 9 4z'],
    jacket: ['M10 100c2-14 14-19 30-22l10 9 10-9c16 3 28 8 30 22z', 'M40 78l10 9-7 13h-9zM60 78l-10 9 7 13h9z'],
    open: ['M12 100c2-14 14-19 29-22 2 7 16 7 18 0 15 3 27 8 29 22z', 'M41 78c2 7 16 7 18 0l3 1c-3 11-21 11-24 0z'],
    robe: ['M8 100c3-17 15-22 31-25l11 11 11-11c16 3 28 8 31 25z', 'M39 75l11 11 11-11 4 2-15 17-15-17z'],
  };

  const gaze = $derived(face.gaze ?? 'round');
  const [cloth, trim] = $derived(COLLARS[face.collar ?? 'open']);
</script>

{#if RIVAL_PICTURES[who]}
  <img class="portrait {still ? 'still' : mood}" src={RIVAL_PICTURES[who]} alt="" />
{:else}
<svg class="portrait {still ? 'still' : mood}" viewBox="0 0 100 100" aria-hidden="true">
  <defs>
    <radialGradient id="{uid}-sky" cx="50%" cy="38%" r="75%">
      <stop offset="0" stop-color={face.sky[0]} />
      <stop offset="1" stop-color={face.sky[1]} />
    </radialGradient>
    <linearGradient id="{uid}-shade" x1="0" x2="1">
      <stop offset=".45" stop-color="#000" stop-opacity="0" />
      <stop offset="1" stop-color="#1a0a2a" stop-opacity=".42" />
    </linearGradient>
    <clipPath id="{uid}-face"><path d="M33 40c0-12 7-18 17-18s17 6 17 18c0 5-.5 11-2.5 17-2.5 7-9.5 14.5-14.5 14.5S38 64 35.5 57C33.5 51 33 45 33 40z" /></clipPath>
  </defs>
  <rect width="100" height="100" fill="url(#{uid}-sky)" />
  <g class="body">
    <g class="head" stroke-linejoin="round" stroke-linecap="round">
      <g stroke="#120b16" stroke-width="1.1">
        <path class="mane" d={face.back} fill={face.hair} />
        {#if face.backLocks}<path class="mane" d={face.backLocks} fill={who === 'yami' ? '#a3264f' : 'none'} stroke={who === 'yami' ? 'none' : face.accent} stroke-width="2" />{/if}
      </g>
    </g>
    <path d="M43 62h14v16c-3 5-11 5-14 0z" fill={face.skin} />
    <path d="M43 68c4 5 10 5 14 0v6c-4 5-10 5-14 0z" fill="#1a0a2a" opacity=".32" />
    <path d={cloth} fill={face.clothes} stroke="#120b16" stroke-width="1.1" />
    <path d={trim} fill={face.trim} stroke="#120b16" stroke-width=".8" />
    <path d={cloth} fill="url(#{uid}-shade)" />
    <g class="head" stroke-linejoin="round" stroke-linecap="round">
      <g fill={face.skin} stroke="#120b16" stroke-width="1">
        <path d="M34 46c-4-2-6 1-5 5s3 7 6 6zM66 46c4-2 6 1 5 5s-3 7-6 6z" />
        <path d="M33 40c0-12 7-18 17-18s17 6 17 18c0 5-.5 11-2.5 17-2.5 7-9.5 14.5-14.5 14.5S38 64 35.5 57C33.5 51 33 45 33 40z" />
      </g>
      <g clip-path="url(#{uid}-face)">
        <rect x="30" y="20" width="40" height="55" fill="url(#{uid}-shade)" />
        <path d="M31 26h38v13c-10-5-28-5-38 0z" fill="#1a0a2a" opacity=".28" />
        <!-- eslint-disable-next-line svelte/no-at-html-tags -- drawn by us, never by a player -->
        {@html face.behindHair ?? ''}
      </g>
      {#if !face.hideEyes}
        {#each [-1, 1] as side}
          <g transform="translate({50 + side * 8.6} 49) scale({side} 1)">
            <g class="eye">
              <path d={EYE_SHAPES[gaze]} fill={who === 'human' ? face.eyes : '#fff'} />
              {#if who !== 'human'}
                <g class="iris">
                  <ellipse cx=".3" cy="-.4" rx="2.7" ry="3.3" fill={face.eyes} />
                  <ellipse cx=".3" cy="-.2" rx="1.3" ry="1.8" fill="#0c0812" />
                </g>
                <circle cx={-0.9 * side} cy="-1.7" r=".95" fill="#fff" />
              {/if}
              <path d={LASHES[gaze]} fill="none" stroke="#120b16" stroke-width="1.5" />
            </g>
            {#if who !== 'human'}<path class="brow" d={BROWS[gaze]} fill="none" stroke={who === 'rocks' ? '#2a1a12' : face.hair} stroke-width="1.7" />{/if}
          </g>
        {/each}
      {/if}
      {#if who !== 'human'}<path d="M50.5 53l1.3 4.2-2.3.5" fill="none" stroke="#120b16" stroke-width=".9" opacity=".6" />{/if}
      {#if face.smile}
        <path
          class="mouth"
          d={SMILES[face.smile]}
          fill={face.smile === 'grin' ? '#fff' : face.smile === 'lips' ? '#c94f63' : 'none'}
          stroke={face.smile === 'lips' ? '#8a2b40' : '#4a1c22'}
          stroke-width={face.smile === 'lips' ? 0.5 : 1.2}
        />
      {/if}
      <g stroke="#120b16" stroke-width="1">
        <path d={face.front} fill={face.hair} />
        {#if face.locks}<path d={face.locks} fill={face.accent} stroke-width={who === 'yami' ? 1 : 0} />{/if}
      </g>
      <!-- eslint-disable-next-line svelte/no-at-html-tags -- drawn by us, never by a player -->
      {@html face.extra ?? ''}
    </g>
  </g>
</svg>
{/if}

<style>
  .portrait {
    display: block;
    width: 100%;
    height: 100%;
  }
  .body {
    transform-origin: 50% 100%;
    animation: breathe 3.6s ease-in-out infinite;
  }
  .head {
    transform-origin: 50% 74%;
    animation: sway 7s ease-in-out infinite;
  }
  .eye {
    animation: blink 4.7s infinite;
  }
  .iris {
    animation: glance 6.3s infinite;
  }
  .thinking .body {
    animation-duration: 1.8s;
  }
  .thinking .iris {
    animation: ponder 2.4s ease-in-out infinite;
  }
  .thinking .brow {
    transform: translateY(1.2px);
  }
  .hurt {
    animation: hit 0.5s linear 2;
  }
  .hurt .eye,
  .beaten .eye {
    animation: none;
    transform: scaleY(0.16);
  }
  .hurt .brow {
    transform: translateY(2px) rotate(14deg);
  }
  .hurt .mouth,
  .beaten .mouth {
    transform: scaleY(-1);
    transform-origin: 50px 64.5px;
  }
  .happy .head {
    animation: laugh 0.5s ease-in-out infinite;
  }
  .beaten .head {
    animation: none;
    transform: rotate(9deg) translateY(4px);
  }
  .beaten {
    filter: saturate(0.4) brightness(0.7);
  }
  .still * {
    animation: none;
  }
  @keyframes breathe {
    50% { transform: scale(1.012, 1.022); }
  }
  @keyframes sway {
    30% { transform: rotate(-1.5deg); }
    70% { transform: rotate(1.5deg) translateX(0.6px); }
  }
  @keyframes blink {
    0%, 94%, 100% { transform: scaleY(1); }
    97% { transform: scaleY(0.06); }
  }
  @keyframes glance {
    0%, 55%, 100% { transform: translateX(0); }
    60%, 80% { transform: translateX(1.3px); }
  }
  @keyframes ponder {
    0%, 100% { transform: translate(-1.3px, 1.2px); }
    50% { transform: translate(1.3px, 1.2px); }
  }
  @keyframes laugh {
    50% { transform: translateY(-2px) rotate(-2deg); }
  }
  @keyframes hit {
    0%, 100% { transform: none; filter: none; }
    20% { transform: translateX(-7%) rotate(-5deg); filter: brightness(1.8) sepia(1) hue-rotate(-50deg) saturate(5); }
    55% { transform: translateX(6%) rotate(4deg); }
  }
</style>
