<script lang="ts">
  import QRCode from 'qrcode';
  import { t } from '../lib/i18n';

  let {
    roomCode,
    onLeave,
  }: {
    roomCode: string;
    onLeave: () => void;
  } = $props();

  const shareUrl = $derived(`${window.location.origin}/room/${roomCode}`);
  const canShare = typeof navigator.share === 'function';
  let copied = $state(false);

  async function invite() {
    try {
      if (canShare) {
        await navigator.share({ title: t.waitingRoom.shareTitle, url: shareUrl });
        return;
      }
      await navigator.clipboard.writeText(shareUrl);
      copied = true;
      setTimeout(() => (copied = false), 1800);
    } catch {
      // The user closed the share sheet, or the browser blocked it: the link stays visible
    }
  }
</script>

<div class="waiting">
  <h1>{t.waitingRoom.title}</h1>
  {#each t.waitingRoom.steps as step}<p>{step}</p>{/each}
  <div class="qr">
    {#await QRCode.toString(shareUrl, { type: 'svg', margin: 0 }) then svg}{@html svg}{/await}
  </div>
  <code>{shareUrl.replace(/^https?:\/\//, '')}</code>
  <button class="btn btn-gold" onclick={invite}>{canShare ? t.waitingRoom.share : copied ? t.waitingRoom.copied : t.waitingRoom.copy}</button>
  <div class="status"><i></i> {t.waitingRoom.waiting}</div>
  <button class="btn" onclick={onLeave}>{t.common.cancel}</button>
</div>

<style>
  .waiting {
    height: 100dvh;
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    gap: 14px;
    padding: 16px;
    text-align: center;
    overflow-y: auto;
  }
  h1 {
    font-size: 32px;
    color: var(--gold);
  }
  p {
    color: #d8ccba;
    line-height: 1.45;
  }
  .qr {
    width: min(230px, 32vh);
    aspect-ratio: 1;
    padding: 14px;
    border-radius: 16px;
    background: #fff;
  }
  code {
    font-size: 16px;
    font-weight: 700;
    user-select: all;
  }
  .btn {
    min-width: 230px;
  }
  .status {
    display: flex;
    align-items: center;
    gap: 9px;
    margin: 6px;
    font-weight: 700;
  }
  .status i {
    width: 11px;
    height: 11px;
    border-radius: 50%;
    background: #4ade80;
    animation: blink 1.1s infinite;
  }
  @keyframes blink {
    50% { opacity: 0.2; }
  }
</style>
