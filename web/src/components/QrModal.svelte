<script lang="ts">
  import QRCode from 'qrcode';

  let {
    roomCode,
    shareUrl,
    waiting = false,
    onClose,
  }: {
    roomCode: string;
    shareUrl: string;
    waiting?: boolean;
    onClose: () => void;
  } = $props();

  let svgHtml = $state('');
  let copied = $state(false);

  $effect(() => {
    QRCode.toString(shareUrl, {
      type: 'svg',
      width: 190,
      margin: 1,
      color: { dark: '#0b0e14', light: '#ffffff' },
    }).then((svg) => {
      svgHtml = svg;
    });
  });

  async function copyLink() {
    try {
      await navigator.clipboard.writeText(shareUrl);
      copied = true;
      setTimeout(() => (copied = false), 1800);
    } catch {
      // Fallback ignored
    }
  }
</script>

<div class="backdrop" role="presentation" onclick={(e) => e.target === e.currentTarget && onClose()}>
  <div class="modal" role="dialog" aria-modal="true" aria-label="Invitar a sala privada">
    <h3>Sala Privada</h3>
    <div class="code">{roomCode}</div>
    {#if waiting}
      <p class="waiting">Esperando a que tu rival escanee el QR o abra el enlace…</p>
    {:else}
      <p class="hint">Comparte este QR o enlace directo para entrar al duelo sin registro.</p>
    {/if}
    <div class="qr-box">
      {@html svgHtml}
    </div>
    <div class="link-row">
      <input type="text" readonly value={shareUrl} />
      <button class="btn btn-gold" onclick={copyLink}>{copied ? 'Copiado ✓' : 'Copiar'}</button>
    </div>
    <button class="btn close-btn" onclick={onClose}>Cerrar</button>
  </div>
</div>

<style>
  .backdrop {
    position: fixed;
    inset: 0;
    background: rgba(4, 3, 8, 0.84);
    display: grid;
    place-items: center;
    z-index: 50;
    padding: 16px;
  }
  .modal {
    width: min(370px, 100%);
    padding: 22px;
    border-radius: 14px;
    background: #14101c;
    border: 1.5px solid var(--gold);
    text-align: center;
    box-shadow: 0 24px 60px rgba(0, 0, 0, 0.75);
  }
  h3 {
    color: var(--gold);
    font-size: 15px;
    text-transform: uppercase;
    letter-spacing: 0.08em;
  }
  .code {
    font-family: ui-monospace, SFMono-Regular, monospace;
    font-size: 24px;
    font-weight: 900;
    letter-spacing: 0.1em;
    margin: 6px 0;
  }
  .hint,
  .waiting {
    font-size: 12.5px;
    color: var(--muted);
    line-height: 1.4;
  }
  .waiting {
    color: #fde68a;
  }
  .qr-box {
    width: 210px;
    height: 210px;
    margin: 14px auto;
    padding: 10px;
    background: #fff;
    border-radius: 10px;
    display: grid;
    place-items: center;
  }
  .link-row {
    display: flex;
    gap: 6px;
    margin-bottom: 12px;
  }
  .link-row input {
    flex: 1;
    min-width: 0;
    padding: 7px 9px;
    border-radius: 7px;
    border: 1px solid var(--gold-dim);
    background: #0b080f;
    color: var(--text);
    font-size: 12px;
  }
  .close-btn {
    width: 100%;
  }
</style>
