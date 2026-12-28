<script lang="ts">
  import { getCard, getCardArtUrl } from '../lib/game-data';

  let {
    cardId = null,
    faceDown = false,
    useArtwork = true,
    compact = false,
  }: {
    cardId: number | null;
    faceDown?: boolean;
    useArtwork?: boolean;
    compact?: boolean;
  } = $props();

  let imgFailed = $state(false);

  $effect(() => {
    void cardId;
    imgFailed = false;
  });

  const card = $derived(cardId !== null ? getCard(cardId) : null);
  const artUrl = $derived(cardId !== null && useArtwork && !imgFailed ? getCardArtUrl(cardId) : null);
</script>

{#if faceDown || !card}
  <div class="card-back" class:compact>
    <span>FM</span>
  </div>
{:else if artUrl}
  <img
    class="card-img"
    src={artUrl}
    alt={card.name}
    loading="lazy"
    onerror={() => (imgFailed = true)}
  />
{:else}
  <div
    class="card-ph {card.category}"
    class:compact
    title={card.name}
  >
    <div class="ph-name">{card.name}</div>
    <div class="ph-mid">
      <span class="ph-type">{card.type}</span>
      {#if card.level > 0}
        <span class="ph-lv">★{card.level}</span>
      {/if}
    </div>
    {#if card.category === 'monster'}
      <div class="ph-stats">
        <span class="atk">{card.atk}</span>
        <span class="def">{card.def}</span>
      </div>
    {:else}
      <div class="ph-stats spell">
        <span>{card.category.toUpperCase()}</span>
        <span>#{card.id}</span>
      </div>
    {/if}
  </div>
{/if}

<style>
  .card-img {
    width: 100%;
    height: 100%;
    object-fit: cover;
    border-radius: 4px;
    display: block;
    border: 1px solid rgba(255, 255, 255, 0.25);
    user-select: none;
    pointer-events: none;
  }

  .card-back {
    width: 100%;
    height: 100%;
    border-radius: 4px;
    border: 1.5px solid #c59b43;
    background: radial-gradient(ellipse at 50% 50%, #3d2211 0%, #633414 48%, #2b160a 100%);
    display: grid;
    place-items: center;
    position: relative;
  }
  .card-back::before {
    content: '';
    width: 62%;
    height: 74%;
    border-radius: 50%;
    background: radial-gradient(ellipse at center, #09060a 0%, #1d141d 68%, #9b6c2c 100%);
    border: 1.5px solid #b88a3e;
  }
  .card-back span {
    position: absolute;
    font-size: 9px;
    font-weight: 900;
    letter-spacing: 0.14em;
    color: #f6d88d;
  }

  .card-ph {
    width: 100%;
    height: 100%;
    border-radius: 4px;
    padding: 5px;
    display: flex;
    flex-direction: column;
    justify-content: space-between;
    border: 1.5px solid #d5ab48;
    background: linear-gradient(170deg, #5c411e 0%, #24190c 100%);
    color: #fff6de;
    text-align: left;
    overflow: hidden;
  }
  .card-ph.magic {
    background: linear-gradient(170deg, #1b5c49 0%, #0d2a22 100%);
    border-color: #5ee2b4;
  }
  .card-ph.trap {
    background: linear-gradient(170deg, #5b2256 0%, #240c23 100%);
    border-color: #d982e8;
  }
  .card-ph.equip {
    background: linear-gradient(170deg, #255666 0%, #0d222b 100%);
    border-color: #7dd3fc;
  }
  .card-ph.ritual {
    background: linear-gradient(170deg, #2a3c73 0%, #101936 100%);
    border-color: #93c5fd;
  }
  .ph-name {
    font-size: 9.5px;
    font-weight: 800;
    line-height: 1.1;
    display: -webkit-box;
    -webkit-line-clamp: 2;
    -webkit-box-orient: vertical;
    overflow: hidden;
  }
  .compact .ph-name {
    font-size: 7.5px;
  }
  .ph-mid {
    display: flex;
    justify-content: space-between;
    align-items: center;
    font-size: 8px;
    color: #e9d5b0;
  }
  .ph-lv {
    color: #facc15;
    font-weight: 800;
  }
  .ph-stats {
    display: flex;
    justify-content: space-between;
    font-size: 8.5px;
    font-weight: 900;
    font-variant-numeric: tabular-nums;
    background: rgba(0, 0, 0, 0.35);
    padding: 1px 3px;
    border-radius: 3px;
  }
  .compact .ph-stats {
    font-size: 7px;
  }
  .ph-stats .atk {
    color: #fde68a;
  }
  .ph-stats .def {
    color: #93c5fd;
  }
  .ph-stats.spell {
    color: #d1fae5;
  }
</style>
