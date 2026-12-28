<script lang="ts">
  import type { Banner, Scene } from '../lib/director.svelte';
  import { cardName, starName } from '../lib/game-data';
  import { t } from '../lib/i18n';
  import CardView from './CardView.svelte';

  let {
    scene,
    banner,
    onSkip,
  }: {
    scene: Scene | null;
    banner: Banner | null;
    onSkip: () => void;
  } = $props();

  /** My card is always on the left, whoever attacks. */
  const fighters = $derived.by(() => {
    if (scene?.kind !== 'clash') return null;
    const { clash, mine } = scene;
    const attacker = {
      cardId: clash.attackerCard as number | null,
      power: clash.attackerPower,
      star: clash.attackerStar,
      defending: false,
      attacks: true,
      dies: clash.destroyed === 'attacker' || clash.destroyed === 'both',
    };
    const defender = {
      cardId: clash.defenderCard,
      power: clash.defenderPower,
      star: clash.defenderStar,
      defending: clash.defenderMode === 'def',
      attacks: false,
      dies: clash.destroyed === 'defender' || clash.destroyed === 'both',
    };
    return mine ? [attacker, defender] : [defender, attacker];
  });
</script>

{#if scene}
  <button class="stage" class:dark={scene.kind === 'trap'} onclick={onSkip} aria-label={t.duel.skip}>
    {#key scene.id}
      {#if scene.kind === 'combine'}
        {@const { step, phase } = scene}
        {@const failed = step.outcome.startsWith('fail')}
        <div class="combine {phase}">
          {#if phase !== 'result'}
            <div class="big left"><CardView cardId={step.a} size="large" /></div>
            <div class="big right"><CardView cardId={step.b} size="large" /></div>
          {:else}
            {#if !failed}<div class="burst"></div>{/if}
            <div class="big result" class:failed><CardView cardId={step.resultId} size="large" /></div>
          {/if}
        </div>
        <p class="caption" class:bad={failed && phase === 'result'}>
          {#if phase !== 'result'}
            &nbsp;
          {:else if failed}
            {t.scene.noMatch}
          {:else if step.outcome === 'equip'}
            {cardName(step.resultId)} <b>+{step.bonusDelta}</b>
          {:else}
            {t.scene.fusion} <b>{cardName(step.resultId)}</b>
          {/if}
        </p>
      {:else if scene.kind === 'clash' && fighters}
        <div class="clash {scene.phase}">
          {#each fighters as f, side}
            <div class="fighter" class:leftside={side === 0} class:attacks={f.attacks} class:dies={f.dies}>
              {#if f.cardId !== null}
                <div class="big" class:defending={f.defending}><CardView cardId={f.cardId} size="large" /></div>
                <div class="power">
                  <small>{f.defending ? t.scene.defensePower : t.scene.attackPower}</small>{f.power}
                  {#if f.star}<span class="star">★ {starName(f.star)} +500</span>{/if}
                </div>
              {:else}
                <div class="open-target">{side === 0 ? t.scene.you : t.scene.rival}</div>
                <div class="power">{t.scene.directAttack}</div>
              {/if}
            </div>
          {/each}
          {#if scene.phase !== 'face'}<div class="impact"></div>{/if}
        </div>
      {:else if scene.kind === 'spell' || scene.kind === 'trap'}
        <div class="burst" class:evil={scene.kind === 'trap'}></div>
        <div class="big cast"><CardView cardId={scene.cardId} size="large" /></div>
        <p class="caption">
          {scene.kind === 'trap' ? (scene.mine ? t.scene.yourTrap : t.scene.rivalTrap) : cardName(scene.cardId)}
          <span>{scene.text}</span>
        </p>
      {/if}
    {/key}
  </button>
{/if}

{#if banner}
  {#key banner.id}
    <button class="banner {banner.tone}" onclick={onSkip} aria-live="polite">
      <strong>{banner.title}</strong>
      {#if banner.subtitle}<span>{banner.subtitle}</span>{/if}
    </button>
  {/key}
{/if}

<style>
  .stage {
    position: fixed;
    inset: 0;
    z-index: 60;
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    gap: 22px;
    border: 0;
    color: #fff;
    font: inherit;
    overflow: hidden;
    cursor: pointer;
    background: radial-gradient(circle, rgba(30, 14, 46, 0.86), rgba(3, 2, 8, 0.95));
    animation: fade 0.16s ease-out;
  }
  .stage.dark {
    background: radial-gradient(circle, rgba(84, 10, 66, 0.9), rgba(8, 1, 8, 0.96));
  }
  .big {
    --h: min(46vh, 58vw);
    position: relative;
    height: var(--h);
    width: calc(var(--h) * 0.686);
    flex-shrink: 0;
    filter: drop-shadow(0 18px 30px rgba(0, 0, 0, 0.8));
  }
  .caption {
    position: relative;
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 4px;
    padding: 0 16px;
    font-size: clamp(20px, 3.4vw, 34px);
    font-weight: 900;
    text-align: center;
    text-shadow: 0 3px 14px #000;
  }
  .caption b {
    color: #ffe08a;
  }
  .caption span {
    font-size: clamp(14px, 2vw, 18px);
    font-weight: 600;
    color: #e6dcf5;
  }
  .caption.bad {
    color: #fda4af;
  }

  /* Fusion */
  .combine {
    position: relative;
    display: grid;
    place-items: center;
    height: min(46vh, 58vw);
  }
  .combine .big {
    grid-area: 1 / 1;
  }
  .combine .left {
    animation: in-left 0.5s cubic-bezier(0.2, 0.9, 0.3, 1.1) both;
  }
  .combine .right {
    animation: in-right 0.5s cubic-bezier(0.2, 0.9, 0.3, 1.1) both;
  }
  .combine.merge .left {
    animation: merge-left 0.38s ease-in both;
  }
  .combine.merge .right {
    animation: merge-right 0.38s ease-in both;
  }
  .result,
  .cast {
    animation: pop 0.5s cubic-bezier(0.2, 1.5, 0.4, 1) both;
  }
  .result.failed {
    animation: thud 0.5s ease-out both;
  }
  .burst {
    position: absolute;
    left: 50%;
    top: 50%;
    width: 130vmax;
    height: 130vmax;
    margin: -65vmax;
    border-radius: 50%;
    pointer-events: none;
    background: repeating-conic-gradient(rgba(255, 214, 110, 0.34) 0 7deg, transparent 7deg 18deg);
    mask: radial-gradient(circle, #000 0, transparent 52%);
    animation: spin 9s linear infinite, fade 0.25s ease-out;
  }
  .burst.evil {
    background: repeating-conic-gradient(rgba(232, 80, 210, 0.4) 0 7deg, transparent 7deg 18deg);
  }

  /* Battle */
  .clash {
    position: relative;
    display: flex;
    align-items: flex-start;
    justify-content: center;
    gap: clamp(16px, 9vw, 130px);
  }
  .fighter {
    --side: 1;
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 14px;
    animation: enter 0.4s cubic-bezier(0.2, 0.9, 0.3, 1.1) both;
  }
  .fighter.leftside {
    --side: -1;
  }
  .fighter .big {
    --h: min(46vh, 56vw);
  }
  .defending {
    transform: rotate(90deg) scale(0.8);
  }
  .power {
    position: relative;
    display: flex;
    flex-direction: column;
    align-items: center;
    font-size: clamp(24px, 5vw, 46px);
    font-weight: 900;
    line-height: 1;
    font-variant-numeric: tabular-nums;
    text-shadow: 0 3px 14px #000;
  }
  .power small {
    font-size: 13px;
    color: #ffe08a;
    letter-spacing: 0.12em;
  }
  .star {
    margin-top: 8px;
    padding: 3px 10px;
    border-radius: 99px;
    background: #ffd35c;
    color: #2b1a00;
    font-size: 14px;
    animation: pop 0.4s 0.45s cubic-bezier(0.2, 1.6, 0.4, 1) both;
  }
  .open-target {
    display: grid;
    place-items: center;
    --h: min(46vh, 56vw);
    height: var(--h);
    width: calc(var(--h) * 0.686);
    border: 3px dashed #fb7185;
    border-radius: 14px;
    font-size: clamp(22px, 4vw, 40px);
    font-weight: 900;
    color: #fda4af;
  }
  .strike .attacks {
    animation: lunge 0.26s ease-in both;
  }
  .end .fighter {
    animation: none;
  }
  .end .fighter:not(.dies):not(.attacks) {
    animation: recoil 0.4s ease-out both;
  }
  .end .dies {
    animation: shatter 0.6s ease-in both;
  }
  .impact {
    position: absolute;
    left: 50%;
    top: 42%;
    width: 60vmin;
    height: 60vmin;
    margin: -30vmin;
    border-radius: 50%;
    pointer-events: none;
    background: radial-gradient(circle, #fff 0, #ffe08a 22%, rgba(255, 110, 40, 0.6) 45%, transparent 68%);
    animation: impact 0.55s 0.12s ease-out both;
  }

  /* Announcements */
  .banner {
    position: fixed;
    left: 0;
    right: 0;
    top: 50%;
    z-index: 65;
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 2px;
    padding: 20px 16px;
    border: 0;
    border-block: 2px solid var(--tone);
    color: #fff;
    font: inherit;
    text-align: center;
    cursor: pointer;
    background: linear-gradient(90deg, transparent, rgba(8, 5, 14, 0.96) 22% 78%, transparent);
    animation: banner 0.3s cubic-bezier(0.2, 0.9, 0.3, 1) both;
    --tone: #c4b5fd;
  }
  .banner.me {
    --tone: var(--gold);
  }
  .banner.opp {
    --tone: #fb7185;
  }
  .banner strong {
    font-size: clamp(28px, 6vw, 58px);
    font-weight: 900;
    line-height: 1.05;
    text-transform: uppercase;
    color: var(--tone);
  }
  .banner span {
    font-size: clamp(14px, 2.2vw, 20px);
    font-weight: 600;
  }

  @keyframes fade { from { opacity: 0; } }
  @keyframes spin { to { rotate: 360deg; } }
  @keyframes banner {
    from { opacity: 0; transform: translateY(-50%) scaleY(0.2); }
    to { opacity: 1; transform: translateY(-50%); }
  }
  @keyframes in-left {
    from { opacity: 0; transform: translate(-90vw, 20vh) rotate(-40deg); }
    to { transform: translateX(-62%) rotate(-7deg); }
  }
  @keyframes in-right {
    from { opacity: 0; transform: translate(90vw, 20vh) rotate(40deg); }
    to { transform: translateX(62%) rotate(7deg); }
  }
  @keyframes merge-left {
    from { transform: translateX(-62%) rotate(-7deg); }
    to { transform: rotate(180deg) scale(0.2); filter: brightness(5); }
  }
  @keyframes merge-right {
    from { transform: translateX(62%) rotate(7deg); }
    to { transform: rotate(-180deg) scale(0.2); filter: brightness(5); }
  }
  @keyframes pop {
    from { opacity: 0; transform: scale(0.2); filter: brightness(6); }
    to { transform: scale(1); }
  }
  @keyframes thud {
    0% { transform: scale(0.7); filter: grayscale(1); }
    30% { transform: translateX(-14px); }
    60% { transform: translateX(10px); }
    100% { transform: none; filter: grayscale(0.5); }
  }
  @keyframes enter {
    from { opacity: 0; transform: translateX(calc(var(--side) * 60vw)); }
  }
  @keyframes lunge {
    40% { transform: translateX(calc(var(--side) * 40px)) rotate(calc(var(--side) * 6deg)); }
    100% { transform: translateX(calc(var(--side) * -45%)) scale(1.12); }
  }
  @keyframes recoil {
    30% { transform: translateX(calc(var(--side) * 34px)); }
  }
  @keyframes shatter {
    20% { filter: brightness(4); transform: scale(1.06); }
    100% { opacity: 0; filter: brightness(2) blur(10px); transform: scale(1.35) rotate(calc(var(--side) * 14deg)); }
  }
  @keyframes impact {
    from { opacity: 1; transform: scale(0.1); }
    to { opacity: 0; transform: scale(1.7); }
  }
</style>
