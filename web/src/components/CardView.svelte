<script lang="ts">
  import { getCard } from '@shared/catalog';
  import { getArtUrl } from '../lib/game-data';

  let {
    cardId,
    faceDown = false,
    size = 'small',
  }: {
    cardId: number | null;
    faceDown?: boolean;
    size?: 'small' | 'large';
  } = $props();

  const card = $derived(cardId !== null ? getCard(cardId) : null);
  const artUrl = $derived(cardId !== null ? getArtUrl(cardId, size) : null);
  let failedUrl = $state<string | null>(null);
</script>

{#if faceDown || !card}
  <div class="card back"></div>
{:else if artUrl && artUrl !== failedUrl}
  <img class="card" src={artUrl} alt={card.name} draggable="false" onerror={() => (failedUrl = artUrl)} />
{:else}
  <div class="card plain {card.category}">
    <strong>{card.name}</strong>
    {#if card.category === 'monster'}<span>{card.atk} / {card.def}</span>{/if}
  </div>
{/if}

<style>
  .card {
    display: block;
    width: 100%;
    height: 100%;
    border-radius: 5%/3.5%;
    user-select: none;
    pointer-events: none;
  }
  img.card {
    object-fit: cover;
    background: #2b2017;
  }
  .back {
    border: 2px solid #c59b43;
    background:
      radial-gradient(ellipse 34% 38% at 50% 50%, #0a060b 0 62%, #d9a441 66% 74%, transparent 78%),
      repeating-conic-gradient(from 0deg at 50% 50%, #5d3115 0 12deg, #7c4720 12deg 24deg);
  }
  .plain {
    display: flex;
    flex-direction: column;
    justify-content: space-between;
    padding: 8%;
    border: 2px solid #d5ab48;
    background: linear-gradient(170deg, #7a5626, #2c1e0f);
    color: #fff6de;
    container-type: size;
    text-align: left;
    overflow: hidden;
  }
  .plain strong,
  .plain span {
    font-size: 13cqw;
    line-height: 1.15;
  }
  .plain.magic,
  .plain.equip {
    background: linear-gradient(170deg, #1b6b54, #0d2a22);
    border-color: #5ee2b4;
  }
  .plain.trap {
    background: linear-gradient(170deg, #7a2a70, #240c23);
    border-color: #d982e8;
  }
  .plain.ritual {
    background: linear-gradient(170deg, #2f4790, #101936);
    border-color: #93c5fd;
  }
</style>
