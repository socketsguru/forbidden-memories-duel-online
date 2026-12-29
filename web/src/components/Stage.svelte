<script lang="ts">
  import { computeStats } from '@shared/catalog';
  import type { Banner, Scene } from '../lib/director.svelte';
  import { cardName, starName } from '../lib/game-data';
  import { t } from '../lib/i18n';
  import CardView from './CardView.svelte';
  import Climb from './Climb.svelte';
  import StarIcon from './StarIcon.svelte';

  let {
    scene,
    banner,
    onSkip,
  }: {
    scene: Scene | null;
    banner: Banner | null;
    onSkip: () => void;
  } = $props();

  const SPARKS = 26;
  const FLAMES = 26;

  const STAR_BONUS = 500;

  /** Power of a monster before and after the equip card it is receiving. */
  const boost = $derived.by(() => {
    if (scene?.kind !== 'combine' || scene.step?.outcome !== 'equip') return null;
    const { resultId, equipBonus, bonusDelta } = scene.step;
    return {
      before: computeStats(scene.terrain, resultId, equipBonus - bonusDelta),
      after: computeStats(scene.terrain, resultId, equipBonus),
    };
  });

  /** My card is always on the left, whoever attacks. */
  const fighters = $derived.by(() => {
    if (scene?.kind !== 'clash') return null;
    const { clash, mine, phase } = scene;
    // The bonus joins the power in plain sight
    const shown = (power: number, star: string | null) => (star && phase === 'face' ? power - STAR_BONUS : power);
    const attacker = {
      cardId: clash.attackerCard as number | null,
      power: shown(clash.attackerPower, clash.attackerStar),
      star: clash.attackerStar,
      defending: false,
      attacks: true,
      dies: clash.destroyed === 'attacker' || clash.destroyed === 'both',
    };
    const defender = {
      cardId: clash.defenderCard,
      power: shown(clash.defenderPower, clash.defenderStar),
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
        {@const { cards, step, phase } = scene}
        {@const failed = step?.outcome.startsWith('fail') ?? false}
        {@const fused = step?.outcome === 'fusion'}
        {@const equips = step?.outcome === 'equip'}
        {@const receiver = step && step.resultId !== step.a ? 1 : 0}
        <div class="combine" style="--force: {scene.force}; --count: {cards.length + (phase === 'result' ? 1 : 0)}">
          <div class="line {phase} {step?.outcome ?? ''}" class:into-next={step && step.resultId !== step.a} style="--n: {cards.length}">
            {#each cards as card, i (card.key)}
              <div class="line-card" class:front={i === 0} class:next={i === 1} style="--x: {i}; --i: {i}">
                <div class="line-pose"><CardView cardId={card.cardId} size="large" /></div>
                {#if phase === 'merge' && equips && i === receiver}
                  {#each ['0% 0%', '100% 0%', '0% 100%', '100% 100%'] as corner}<i class="glint" style="--at: {corner}"></i>{/each}
                {/if}
              </div>
            {/each}
            {#if phase === 'merge' && fused}<div class="light"></div>{/if}
          </div>
          {#if phase === 'result' && step && (fused || equips)}
            {#if equips}{#each { length: scene.force } as _, i}<i class="halo" style="--i: {i}"></i>{/each}{/if}
            <div class="reveal" class:empowered={equips}><CardView cardId={step.resultId} size="large" /></div>
            {#if fused}<div class="flash"></div>{/if}
            {#each { length: fused ? SPARKS : scene.force * 12 } as _, i}
              <i class="spark" style="--sx: {((i * 61) % 100) - 50}vw; --sy: {((i * 37) % 80) - 40}vh; --sd: {(i % 6) * 60}ms"></i>
            {/each}
          {/if}
        </div>
        <p class="caption" class:bad={failed}>
          {#if phase !== 'result' || !step}
            &nbsp;
          {:else if failed}
            {t.scene.noMatch}
          {:else if boost}
            <b class="gained" style="--force: {scene.force}">+{step.bonusDelta}</b>
            <span class="climbing">
              ⚔ <Climb from={boost.before.atk} to={boost.after.atk} delay={350} />
              &nbsp; 🛡 <Climb from={boost.before.def} to={boost.after.def} delay={350} />
            </span>
          {:else}
            {t.scene.fusion} <b>{cardName(step.resultId)}</b>
          {/if}
        </p>
      {:else if scene.kind === 'clash' && fighters}
        <div class="clash {scene.phase}" style="--force: {scene.force}">
          {#each fighters as f, side}
            <div class="fighter" class:leftside={side === 0} class:attacks={f.attacks} class:dies={f.dies}>
              {#if f.star && scene.phase !== 'face'}
                <span class="bonus"><b><StarIcon star={f.star} /></b> {starName(f.star)} +{STAR_BONUS}</span>
              {/if}
              {#if f.cardId !== null}
                <div class="big" class:defending={f.defending} class:blessed={f.star && scene.phase !== 'face'}>
                  <div class="paper"><CardView cardId={f.cardId} size="large" /></div>
                  {#if f.dies && scene.phase === 'end'}
                    <div class="flames">{#each { length: FLAMES } as _, i}<i style="--fx: {(i * 100) / FLAMES}%; --fd: {-((i * 97) % 420)}ms; --fs: {0.75 + ((i * 53) % 60) / 100}"></i>{/each}</div>
                  {/if}
                </div>
                <div class="power">
                  <small>{f.defending ? t.scene.defensePower : t.scene.attackPower}</small>{f.power}
                </div>
              {:else}
                <div class="open-target">
                  {side === 0 ? t.scene.you : t.scene.rival}
                  {#if scene.phase === 'end'}
                    {#each { length: scene.force } as _, i}<i class="slash" style="--turn: {[-38, 34, -8, 80][i]}deg; --wait: {i * 170}ms; --hit: {i + 1}"></i>{/each}
                  {/if}
                </div>
                <div class="power">{t.scene.directAttack}</div>
              {/if}
            </div>
          {/each}
          {#if scene.phase === 'strike' || scene.phase === 'end'}<div class="impact"></div>{/if}
          {#if scene.force >= 3 && scene.phase === 'end'}<div class="flash late"></div>{/if}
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
    <button class="banner {banner.tone}" class:low={banner.low} onclick={onSkip} aria-live="polite">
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
    background: radial-gradient(circle, rgba(16, 8, 28, 0.66), rgba(3, 2, 8, 0.92));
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

  /* Fusion line: cards wait side by side; the two on the left orbit each other until they become one */
  .combine {
    --w: min(24vh, calc(84vw / max(var(--count, 3), 3.4)));
    position: relative;
    display: grid;
    place-items: center;
    width: 100%;
    height: min(62vh, 120vw);
  }
  .line {
    position: relative;
    width: 100%;
    height: calc(var(--w) / 0.686);
  }
  .line-card {
    position: absolute;
    left: 50%;
    top: 0;
    width: var(--w);
    height: 100%;
    transform: translateX(calc(-50% + (var(--x) - (var(--n) - 1) / 2) * var(--w) * 1.1));
    transition: transform 0.35s cubic-bezier(0.3, 0.9, 0.3, 1);
  }
  .line-pose {
    height: 100%;
    filter: drop-shadow(0 14px 18px rgba(0, 0, 0, 0.7));
  }
  .line.line .line-pose {
    animation: line-up 0.4s calc(var(--i) * 170ms) cubic-bezier(0.2, 0.9, 0.3, 1.1) backwards;
  }
  .line.merge .front {
    z-index: 1;
  }
  /* Both turn clockwise around the point halfway between them, always upright */
  .merge.fusion .front .line-pose {
    --side: -1;
    animation: orbit 1.3s linear both;
  }
  .merge.fusion .next .line-pose {
    --side: 1;
    animation: orbit 1.3s linear both;
  }
  .light {
    position: absolute;
    left: calc(50% + (0.5 - (var(--n) - 1) / 2) * var(--w) * 1.1);
    top: 50%;
    z-index: 2;
    width: calc(var(--w) * 3.6);
    aspect-ratio: 1;
    border-radius: 50%;
    background:
      radial-gradient(circle, #fff 0 9%, rgba(205, 185, 255, 0.85) 20%, rgba(130, 90, 255, 0.3) 38%, transparent 60%),
      repeating-conic-gradient(from 8deg, rgba(235, 225, 255, 0.85) 0 2deg, transparent 2deg 31deg);
    mask: radial-gradient(circle, #000 20%, transparent 68%);
    animation: ignite 1.3s ease-in both;
  }
  .flash {
    position: fixed;
    inset: 0;
    background: #fff;
    pointer-events: none;
    animation: flash 0.6s ease-out both;
  }
  .reveal {
    --h: min(58vh, 112vw);
    position: absolute;
    height: var(--h);
    width: calc(var(--h) * 0.686);
    filter: drop-shadow(0 24px 34px rgba(0, 0, 0, 0.85));
    animation: turn-in 0.55s 0.12s cubic-bezier(0.2, 0.8, 0.3, 1) both;
  }
  .result.fusion .front .line-pose,
  .result.equip .front .line-pose {
    visibility: hidden;
  }
  .result.fusion .line-card,
  .result.equip .line-card {
    opacity: 0.4;
  }
  .spark {
    position: absolute;
    left: 50%;
    top: 50%;
    width: 7px;
    height: 7px;
    border-radius: 50%;
    background: #fff;
    box-shadow: 0 0 10px 3px #c9a8ff;
    pointer-events: none;
    animation: spark 1.1s var(--sd) ease-out both;
  }
  /* The equip card slides over the monster, both turn around as one, and only the monster comes back */
  .merge.equip:not(.into-next) .next,
  .merge.equip.into-next .front {
    z-index: 2;
  }
  .merge.equip:not(.into-next) .next .line-pose {
    --to: -110%;
    animation: slide-over 1s both;
  }
  .merge.equip.into-next .front .line-pose {
    --to: 110%;
    animation: slide-over 1s both;
  }
  .merge.equip:not(.into-next) .front .line-pose,
  .merge.equip.into-next .next .line-pose {
    animation: turn-around 1s both;
  }
  .glint {
    position: absolute;
    left: 0;
    top: 0;
    width: 100%;
    height: 100%;
    pointer-events: none;
    background: radial-gradient(circle at var(--at), #fff 0 3%, rgba(255, 190, 255, 0.85) 7%, transparent 17%);
    scale: 1.12;
    animation: glint 0.3s 0.72s ease-out both;
  }
  .halo {
    position: absolute;
    width: calc(40vmin + var(--i) * 17vmin);
    aspect-ratio: 1;
    border-radius: 50%;
    border: calc(3px + var(--force) * 2px) solid rgba(255, 205, 255, 0.9);
    background: radial-gradient(circle, rgba(255, 120, 255, 0.5), rgba(190, 40, 255, 0.24) 45%, transparent 70%);
    box-shadow: 0 0 calc(var(--force) * 22px) rgba(225, 80, 255, 0.95);
    animation: halo 0.95s calc(var(--i) * 110ms) ease-out both;
  }
  .reveal.empowered {
    --h: min(calc(40vh + var(--force) * 4.5vh), 104vw);
    animation: turn-in 0.45s cubic-bezier(0.2, 0.8, 0.3, 1) both, charged 1.1s 0.35s ease-out both;
  }
  .gained {
    font-size: calc(26px + var(--force) * 11px);
    line-height: 1;
    animation: pop 0.45s 0.15s cubic-bezier(0.2, 1.6, 0.4, 1) both;
  }
  .caption .climbing {
    font-size: clamp(22px, 4vw, 38px);
    font-weight: 900;
    font-variant-numeric: tabular-nums;
  }
  .merge.fail_keep_first .next .line-pose,
  .merge.fail_keep_second .front .line-pose {
    animation: discard 0.9s ease-in both;
  }
  .merge.fail_keep_first .next .line-pose {
    --away: 1;
  }
  .merge.fail_keep_second .front .line-pose {
    --away: -1;
  }
  /* The one that stays takes the knock and stands its ground */
  .merge.fail_keep_first .front .line-pose {
    --away: -1;
    animation: hold-ground 0.9s ease-out both;
  }
  .merge.fail_keep_second .next .line-pose {
    --away: 1;
    animation: hold-ground 0.9s ease-out both;
  }
  .cast {
    animation: pop 0.5s cubic-bezier(0.2, 1.5, 0.4, 1) both;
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
    position: relative;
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
  /* The guardian star that decides the battle hangs over its monster */
  .bonus {
    position: absolute;
    bottom: calc(100% + 10px);
    z-index: 3;
    display: flex;
    align-items: center;
    gap: 8px;
    padding: 5px 18px 5px 6px;
    border-radius: 99px;
    background: #ffd35c;
    color: #2b1a00;
    font-size: clamp(17px, 3vw, 27px);
    font-weight: 900;
    white-space: nowrap;
    box-shadow: 0 0 44px 8px rgba(255, 200, 60, 0.75);
    animation: pop 0.45s cubic-bezier(0.2, 1.6, 0.4, 1) both;
  }
  .bonus b {
    display: grid;
    place-items: center;
    width: 1.7em;
    height: 1.7em;
    border-radius: 50%;
    background: #2b1a00;
    color: #ffe08a;
  }
  .blessed::before {
    content: '';
    position: absolute;
    inset: -4%;
    border-radius: 6%;
    box-shadow: 0 0 60px 18px rgba(255, 205, 70, 0.85);
  }
  .slash {
    position: absolute;
    left: 50%;
    top: 50%;
    width: calc(var(--h) * (0.75 + var(--hit) * 0.3));
    height: calc(5px + var(--hit) * 5px);
    border-radius: 50%;
    background: linear-gradient(90deg, transparent, #fff 25% 75%, transparent);
    box-shadow: 0 0 26px 7px rgba(255, 90, 40, 0.95);
    animation: slash 0.36s var(--wait) ease-out both;
  }
  .flash.late {
    animation-delay: 0.34s;
    opacity: 0;
  }
  .open-target {
    position: relative;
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
  /* The loser burns from the bottom up, like in the original */
  .end .dies .paper {
    mask: linear-gradient(to top, transparent calc(var(--burnt) - 12%), #000 var(--burnt));
    animation: burn 0.95s ease-in both;
  }
  .paper {
    height: 100%;
  }
  /* A row of flames that climbs with the burning edge */
  .flames {
    position: absolute;
    inset: 0;
    animation: climb 0.95s ease-in both;
  }
  .flames i {
    position: absolute;
    left: var(--fx);
    bottom: -9%;
    width: 30%;
    height: 34%;
    margin-left: -13%;
    border-radius: 50% 50% 42% 42% / 75% 75% 25% 25%;
    background: radial-gradient(ellipse at 50% 78%, #fffbe0 0 12%, #ffd24a 30%, rgba(255, 105, 15, 0.9) 52%, rgba(190, 30, 0, 0.35) 66%, transparent 74%);
    mix-blend-mode: screen;
    transform-origin: 50% 100%;
    animation: flame 0.42s var(--fd) ease-out infinite;
  }
  .impact {
    position: absolute;
    left: 50%;
    top: 42%;
    --size: calc(46vmin + var(--force) * 14vmin);
    width: var(--size);
    height: var(--size);
    margin: calc(var(--size) / -2);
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
  .banner.low {
    top: 82%;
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
  @keyframes line-up {
    from { opacity: 0; transform: translateY(70vh) rotate(16deg); }
  }
  @keyframes orbit {
    0% {
      transform: translateX(calc(var(--side) * -55%)) rotate(0deg) translateX(calc(var(--side) * 55%)) rotate(0deg) rotateY(80deg);
      filter: brightness(1);
    }
    12% {
      transform: translateX(calc(var(--side) * -55%)) rotate(0deg) translateX(calc(var(--side) * 55%)) rotate(0deg) rotateY(0deg);
      filter: brightness(1);
    }
    45% {
      transform: translateX(calc(var(--side) * -55%)) rotate(200deg) translateX(calc(var(--side) * 50%)) rotate(-200deg) rotateY(0deg);
      filter: brightness(1.1);
    }
    72% {
      transform: translateX(calc(var(--side) * -55%)) rotate(540deg) translateX(calc(var(--side) * 36%)) rotate(-540deg) rotateY(0deg);
      filter: brightness(1.5);
    }
    100% {
      transform: translateX(calc(var(--side) * -55%)) rotate(1080deg) translateX(calc(var(--side) * 5%)) rotate(-1080deg) rotateY(0deg);
      filter: brightness(3);
    }
  }
  @keyframes ignite {
    0%, 30% { opacity: 0; transform: translate(-50%, -50%) scale(0.05); }
    70% { opacity: 1; transform: translate(-50%, -50%) scale(0.5) rotate(40deg); }
    100% { opacity: 1; transform: translate(-50%, -50%) scale(1.3) rotate(90deg); }
  }
  @keyframes flash {
    20% { opacity: 1; }
    100% { opacity: 0; }
  }
  @keyframes turn-in {
    from { transform: perspective(900px) rotateY(-88deg) scale(0.75); }
    to { transform: perspective(900px) rotateY(0) scale(1); }
  }
  @keyframes spark {
    from { opacity: 1; transform: translate(0, 0); }
    to { opacity: 0; transform: translate(var(--sx), calc(var(--sy) + 14vh)) scale(0.3); }
  }
  @keyframes slide-over {
    42%, 48% { opacity: 1; transform: translateX(var(--to)); animation-timing-function: ease-in; }
    60% { opacity: 1; transform: translateX(var(--to)) perspective(700px) rotateY(90deg); }
    60.1%, 100% { opacity: 0; transform: translateX(var(--to)) perspective(700px) rotateY(90deg); }
  }
  @keyframes turn-around {
    0%, 48% { transform: none; animation-timing-function: ease-in; }
    60% { transform: perspective(700px) rotateY(90deg); }
    60.1% { transform: perspective(700px) rotateY(-90deg); animation-timing-function: ease-out; }
    74%, 100% { transform: perspective(700px) rotateY(0); }
  }
  @keyframes glint {
    from { opacity: 0; scale: 0.7; }
    50% { opacity: 1; scale: 1.2; }
  }
  @keyframes halo {
    from { opacity: 1; transform: scale(0.1); }
    to { opacity: 0; transform: scale(2.1); }
  }
  @keyframes charged {
    30% { filter: brightness(1.5) drop-shadow(0 0 calc(var(--force) * 16px) #f3a6ff); }
    to { filter: drop-shadow(0 0 calc(var(--force) * 9px) #d97bff); }
  }
  @keyframes discard {
    30% { transform: translateX(calc(var(--away) * -9%)); filter: brightness(1); }
    34% { transform: translateX(calc(var(--away) * -9%)); filter: brightness(3); }
    50% { transform: translate(calc(var(--away) * 22%), -12%) rotate(calc(var(--away) * 14deg)); filter: grayscale(0.7); }
    100% { opacity: 0; transform: translate(calc(var(--away) * 70%), 80vh) rotate(calc(var(--away) * 160deg)); filter: grayscale(1); }
  }
  @keyframes hold-ground {
    30% { transform: translateX(calc(var(--away) * -9%)); filter: brightness(1); }
    34% { transform: translateX(calc(var(--away) * -9%)); filter: brightness(2.2); }
    48% { transform: translateX(calc(var(--away) * 6%)); filter: brightness(1); }
  }
  @keyframes pop {
    from { opacity: 0; transform: scale(0.2); filter: brightness(6); }
    to { transform: scale(1); }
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
  @property --burnt {
    syntax: '<percentage>';
    inherits: false;
    initial-value: 0%;
  }
  @keyframes burn {
    from { --burnt: 0%; filter: brightness(1.6); }
    to { --burnt: 115%; filter: brightness(0.7) sepia(1); }
  }
  @keyframes climb {
    85% { opacity: 1; }
    to { opacity: 0; transform: translateY(-104%); }
  }
  @keyframes flame {
    from { opacity: 0.9; transform: scale(calc(var(--fs) * 0.8), calc(var(--fs) * 0.55)); }
    60% { opacity: 1; transform: translateY(-14%) scale(var(--fs), calc(var(--fs) * 1.25)); }
    to { opacity: 0; transform: translateY(-48%) scale(calc(var(--fs) * 0.35), var(--fs)); }
  }
  @keyframes slash {
    from { opacity: 1; transform: translate(-50%, -50%) rotate(var(--turn)) scaleX(0); }
    45% { opacity: 1; transform: translate(-50%, -50%) rotate(var(--turn)) scaleX(1); }
    to { opacity: 0; transform: translate(-50%, -50%) rotate(var(--turn)) scale(1.15, 0.1); }
  }
  @keyframes impact {
    from { opacity: 1; transform: scale(0.1); }
    to { opacity: 0; transform: scale(1.7); }
  }
</style>
