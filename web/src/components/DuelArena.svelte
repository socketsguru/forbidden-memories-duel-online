<script lang="ts">
  import type { ClientMessage } from '@shared/protocol';
  import type { BattleMode, PlayerView, SanitizedMonsterSlot } from '@shared/types';
  import { TERRAIN_INFO, getCard, getFieldMod, previewCombo } from '../lib/game-data';
  import CardView from './CardView.svelte';
  import QrModal from './QrModal.svelte';

  let {
    view,
    shareUrl,
    toastError = '',
    onSend,
    onLeave,
  }: {
    view: PlayerView;
    shareUrl: string;
    toastError?: string;
    onSend: (msg: ClientMessage) => void;
    onLeave: () => void;
  } = $props();

  let selectedHand = $state<number[]>([]);
  let chosenMode = $state<BattleMode>('atk');
  let chosenStar = $state<string>('');
  let selectedAttacker = $state<number | null>(null);
  let inspectedCardId = $state<number | null>(null);
  let useArtwork = $state(true);
  let showQr = $state(false);
  let nowMs = $state(Date.now());

  $effect(() => {
    document.body.dataset.terrain = view.terrain;
    return () => {
      document.body.dataset.terrain = 'normal';
    };
  });

  // Timer tick for PvP turn clock
  $effect(() => {
    const id = setInterval(() => {
      nowMs = Date.now();
    }, 500);
    return () => clearInterval(id);
  });

  // Clear stale selections when turn/phase changes
  $effect(() => {
    void view.turnNumber;
    void view.activeSeat;
    selectedHand = [];
    selectedAttacker = null;
  });

  const me = $derived(view.players[view.yourSeat]);
  const oppSeat = $derived<0 | 1>(view.yourSeat === 0 ? 1 : 0);
  const opp = $derived(view.players[oppSeat]);
  const isMyTurn = $derived(view.status === 'active' && view.activeSeat === view.yourSeat);
  const terrainMeta = $derived(TERRAIN_INFO[view.terrain]);
  const oppHasMonsters = $derived(opp.monsters.some((m) => m !== null));
  const secondsLeft = $derived(
    view.turnDeadlineMs ? Math.max(0, Math.ceil((view.turnDeadlineMs - nowMs) / 1000)) : null
  );

  const handCards = $derived(me.hand ?? []);
  const selectedIds = $derived(selectedHand.map((i) => handCards[i]).filter((x) => x !== undefined));
  const comboPreview = $derived(previewCombo(selectedIds));
  const previewCard = $derived(comboPreview ? getCard(comboPreview.cardId) : null);

  $effect(() => {
    if (previewCard && previewCard.stars.length > 0 && !previewCard.stars.includes(chosenStar)) {
      chosenStar = previewCard.stars[0];
    }
  });

  const inspectedCard = $derived(
    inspectedCardId !== null
      ? getCard(inspectedCardId)
      : previewCard ?? (handCards[0] ? getCard(handCards[0]) : null)
  );

  function effectiveMonsterStats(slot: SanitizedMonsterSlot) {
    if (slot.cardId === null) return null;
    const c = getCard(slot.cardId);
    if (!c) return null;
    const mod = getFieldMod(view.terrain, c.type);
    const atk = Math.max(0, Math.min(9999, (c.atk ?? 0) + mod + slot.equipBonus - slot.debuffPenalty));
    const def = Math.max(0, Math.min(9999, (c.def ?? 0) + mod + slot.equipBonus - slot.debuffPenalty));
    return { atk, def, delta: mod + slot.equipBonus - slot.debuffPenalty, mod };
  }

  function toggleHandCard(idx: number) {
    if (!isMyTurn || view.playedThisTurn) return;
    selectedAttacker = null;
    const pos = selectedHand.indexOf(idx);
    if (pos >= 0) {
      selectedHand = selectedHand.filter((x) => x !== idx);
    } else {
      selectedHand = [...selectedHand, idx];
    }
    const cid = handCards[idx];
    if (cid !== undefined) inspectedCardId = cid;
  }

  function playSelected(targetSlot: number | null = null, faceUp = true) {
    if (!isMyTurn || view.playedThisTurn || selectedHand.length === 0) return;
    onSend({
      type: 'play',
      handIndices: selectedHand,
      targetSlot,
      mode: chosenMode,
      guardianStar: chosenStar || undefined,
      faceUp,
    });
    selectedHand = [];
  }

  function handlePlayerMonsterClick(slotIdx: number) {
    const mon = me.monsters[slotIdx];
    if (mon && mon.cardId !== null) inspectedCardId = mon.cardId;
    if (!isMyTurn) return;

    // If hand cards are selected and we haven't played yet -> fuse/equip onto this slot (or summon into empty)!
    if (!view.playedThisTurn && selectedHand.length > 0) {
      playSelected(slotIdx, true);
      return;
    }

    // Otherwise select attacker (if ATK and ready) or toggle position
    if (!mon) return;
    if (selectedAttacker === slotIdx) {
      // Clicking again toggles ATK/DEF if not attacked yet
      if (!mon.attackedThisTurn) {
        onSend({ type: 'toggle_position', slot: slotIdx });
      }
      selectedAttacker = null;
      return;
    }
    if (mon.mode === 'atk' && !mon.attackedThisTurn && view.turnNumber > 1 && me.remainingTurnsNoAttack === 0) {
      selectedAttacker = slotIdx;
    } else if (!mon.attackedThisTurn) {
      onSend({ type: 'toggle_position', slot: slotIdx });
    }
  }

  function handleOppMonsterClick(slotIdx: number) {
    const mon = opp.monsters[slotIdx];
    if (mon && mon.cardId !== null && mon.faceUp) inspectedCardId = mon.cardId;
    if (!isMyTurn || selectedAttacker === null || !mon) return;
    onSend({ type: 'attack', attackerSlot: selectedAttacker, targetSlot: slotIdx });
    selectedAttacker = null;
  }

  function handleDirectAttack() {
    if (!isMyTurn || selectedAttacker === null || oppHasMonsters) return;
    onSend({ type: 'attack', attackerSlot: selectedAttacker, targetSlot: 'direct' });
    selectedAttacker = null;
  }

  function handlePlayerMtClick(slotIdx: number) {
    const mt = me.magicTraps[slotIdx];
    if (!mt || mt.cardId === null) return;
    inspectedCardId = mt.cardId;
    if (!isMyTurn) return;
    const tpl = getCard(mt.cardId);
    if (tpl && tpl.category !== 'trap') {
      onSend({ type: 'activate_set', mtSlot: slotIdx, mode: chosenMode, guardianStar: chosenStar || undefined });
    }
  }

  const lastLog = $derived(view.log[view.log.length - 1]?.text ?? '');
  const didIWin = $derived(view.winnerSeat === view.yourSeat);
</script>

<div class="arena-root">
  <header>
    <div class="h-left">
      <button class="btn" onclick={onLeave}>← Lobby</button>
      <span class="room-tag">{view.roomCode}</span>
      <span class="mod-pill">MOD 15</span>
    </div>

    <div class="h-mid">
      {#if view.status === 'waiting'}
        <span class="status-pill wait">Esperando rival… comparte el QR</span>
      {:else if view.status === 'finished'}
        <span class="status-pill {didIWin ? 'win' : 'lose'}">
          {didIWin ? '¡VICTORIA!' : 'DERROTA'}
        </span>
      {:else if isMyTurn}
        <span class="status-pill my">
          TU TURNO · {view.playedThisTurn ? 'BATALLA' : 'COLOCAR / FUSIONAR'}
          {#if secondsLeft !== null} · {secondsLeft}s{/if}
        </span>
      {:else}
        <span class="status-pill opp">
          TURNO RIVAL{secondsLeft !== null ? ` · ${secondsLeft}s` : ''}
        </span>
      {/if}
    </div>

    <div class="h-right">
      <button class="btn" onclick={() => (useArtwork = !useArtwork)}>
        Arte: {useArtwork ? 'Cartas' : 'SVG'}
      </button>
      {#if view.mode === 'pvp'}
        <button class="btn" onclick={() => (showQr = true)}>QR Sala</button>
      {/if}
      <button class="btn btn-danger" disabled={view.status !== 'active'} onclick={() => onSend({ type: 'surrender' })}>
        Rendirse
      </button>
      <button class="btn btn-gold" disabled={!isMyTurn} onclick={() => onSend({ type: 'end_turn' })}>
        Fin de Turno
      </button>
    </div>
  </header>

  <main class="shell">
    <section class="play-col">
      <!-- Opponent HUD -->
      <div class="hud">
        <div class="hud-name">
          <span class="conn-dot" class:on={view.connected[oppSeat]}></span>
          <span>{opp.name}</span>
          <span class="hud-meta">Mazo {opp.deckCount} · Mano {opp.handCount} · GY {opp.graveyardCount}</span>
          {#if opp.remainingTurnsNoAttack > 0}
            <span class="seal-pill">🔒 {opp.remainingTurnsNoAttack}t</span>
          {/if}
        </div>
        <div class="lp-group">
          <div class="lp-bar"><div class="lp-fill opp" style="width: {(opp.lp / 8000) * 100}%"></div></div>
          <span class="lp-num opp-c">{opp.lp}</span>
        </div>
      </div>

      <!-- 5x5 Board -->
      <div class="board">
        <!-- Opponent M/T -->
        <div class="lane">
          {#each opp.magicTraps as mt, idx}
            <div class="slot mt">
              {#if mt}
                <div class="card-unit">
                  <CardView cardId={mt.cardId} faceDown={!mt.faceUp} {useArtwork} compact />
                </div>
              {:else}
                <span class="slot-hint">M/T</span>
              {/if}
            </div>
          {/each}
        </div>

        <!-- Opponent Monsters -->
        <div class="lane">
          {#each opp.monsters as mon, idx}
            {@const stats = mon ? effectiveMonsterStats(mon) : null}
            <div
              class="slot"
              class:targetable={isMyTurn && selectedAttacker !== null && mon !== null}
            >
              {#if mon}
                <button
                  class="card-unit"
                  class:def={mon.mode === 'def'}
                  onclick={() => handleOppMonsterClick(idx)}
                  onmouseenter={() => { if (mon.faceUp && mon.cardId !== null) inspectedCardId = mon.cardId; }}
                >
                  <CardView cardId={mon.cardId} faceDown={!mon.faceUp} {useArtwork} compact />
                  <span class="mode-chip" class:def={mon.mode === 'def'}>{mon.mode.toUpperCase()}</span>
                  {#if stats && mon.faceUp}
                    <span class="stat-pill" class:buff={stats.delta > 0} class:debuff={stats.delta < 0}>
                      {mon.mode === 'def' ? `D ${stats.def}` : `A ${stats.atk}`}
                    </span>
                  {/if}
                </button>
              {:else}
                <span class="slot-hint">MON</span>
              {/if}
            </div>
          {/each}
        </div>

        <!-- Field Divider -->
        <div class="divider">
          <span>Terreno: <strong>{terrainMeta.label}</strong> ({terrainMeta.desc})</span>
          {#if isMyTurn && selectedAttacker !== null && !oppHasMonsters}
            <button class="direct-btn" onclick={handleDirectAttack}>
              ⚔ ATAQUE DIRECTO
            </button>
          {:else}
            <span class="log-inline">{toastError || lastLog}</span>
          {/if}
          <span>Turno {view.turnNumber}</span>
        </div>

        <!-- Player Monsters -->
        <div class="lane">
          {#each me.monsters as mon, idx}
            {@const stats = mon ? effectiveMonsterStats(mon) : null}
            {@const canPlace = isMyTurn && !view.playedThisTurn && selectedHand.length > 0}
            <div
              class="slot"
              class:placeable={canPlace}
              class:atk-selected={selectedAttacker === idx}
            >
              {#if mon}
                <button
                  class="card-unit"
                  class:def={mon.mode === 'def'}
                  class:spent={mon.attackedThisTurn}
                  onclick={() => handlePlayerMonsterClick(idx)}
                  onmouseenter={() => { if (mon.cardId !== null) inspectedCardId = mon.cardId; }}
                  title={isMyTurn ? (canPlace ? 'Clic para fusionar/equipar sobre este monstruo' : 'Clic para atacar o cambiar ATK/DEF') : ''}
                >
                  <CardView cardId={mon.cardId} {useArtwork} compact />
                  <span class="mode-chip" class:def={mon.mode === 'def'}>{mon.mode.toUpperCase()}</span>
                  {#if stats}
                    <span class="stat-pill" class:buff={stats.delta > 0} class:debuff={stats.delta < 0}>
                      {mon.mode === 'def' ? `D ${stats.def}` : `A ${stats.atk}`}
                    </span>
                  {/if}
                </button>
              {:else if canPlace}
                <button class="empty-place-btn" onclick={() => playSelected(idx, true)}>
                  Colocar aquí
                </button>
              {:else}
                <span class="slot-hint">MON</span>
              {/if}
            </div>
          {/each}
        </div>

        <!-- Player M/T -->
        <div class="lane">
          {#each me.magicTraps as mt, idx}
            <div class="slot mt">
              {#if mt}
                <button
                  class="card-unit"
                  onclick={() => handlePlayerMtClick(idx)}
                  onmouseenter={() => { if (mt.cardId !== null) inspectedCardId = mt.cardId; }}
                  title="Clic para activar magia/ritual/equipo colocado"
                >
                  <CardView cardId={mt.cardId} {useArtwork} compact />
                  {#if !mt.faceUp}
                    <span class="mode-chip def">SET</span>
                  {/if}
                </button>
              {:else}
                <span class="slot-hint">M/T</span>
              {/if}
            </div>
          {/each}
        </div>
      </div>

      <!-- Player HUD -->
      <div class="hud">
        <div class="hud-name">
          <span class="conn-dot" class:on={view.connected[view.yourSeat]}></span>
          <span style="color: var(--gold)">{me.name}</span>
          <span class="hud-meta">Mazo {me.deckCount} · Mano {me.handCount} · GY {me.graveyardCount}</span>
          {#if me.remainingTurnsNoAttack > 0}
            <span class="seal-pill">🔒 {me.remainingTurnsNoAttack}t</span>
          {/if}
        </div>
        <div class="lp-group">
          <div class="lp-bar"><div class="lp-fill" style="width: {(me.lp / 8000) * 100}%"></div></div>
          <span class="lp-num me-c">{me.lp}</span>
        </div>
      </div>

      <!-- Hand Dock -->
      <div class="hand-dock">
        <div class="hand-row">
          {#each handCards as cid, idx (`${idx}-${cid}`)}
            {@const ord = selectedHand.indexOf(idx)}
            <button
              class="hand-card"
              class:sel={ord >= 0}
              onclick={() => toggleHandCard(idx)}
              onmouseenter={() => (inspectedCardId = cid)}
            >
              {#if ord >= 0}
                <span class="ord">{ord + 1}</span>
              {/if}
              <CardView cardId={cid} {useArtwork} />
            </button>
          {/each}
        </div>

        <div class="hand-actions">
          <div class="mode-toggle">
            <button class:active={chosenMode === 'atk'} onclick={() => (chosenMode = 'atk')}>ATK</button>
            <button class:active={chosenMode === 'def'} onclick={() => (chosenMode = 'def')}>DEF</button>
          </div>
          <button
            class="btn btn-gold"
            disabled={!isMyTurn || view.playedThisTurn || selectedHand.length === 0}
            onclick={() => playSelected(null, true)}
          >
            {selectedHand.length > 1 ? 'Fusionar / Jugar' : 'Jugar'}
          </button>
          <div class="sub-act-row">
            <button
              class="btn tiny"
              disabled={!isMyTurn || view.playedThisTurn || selectedHand.length !== 1}
              onclick={() => playSelected(null, false)}
            >
              Setear
            </button>
            <button class="btn tiny" disabled={selectedHand.length === 0} onclick={() => (selectedHand = [])}>
              Limpiar
            </button>
          </div>
        </div>
      </div>
    </section>

    <!-- Fixed Right Inspector Sidebar (Zero Scroll) -->
    <aside>
      <div class="inspector-img-wrap">
        {#if inspectedCard}
          <div class="ins-frame">
            <CardView cardId={inspectedCard.id} {useArtwork} />
          </div>
        {/if}
      </div>

      <div class="ins-meta">
        {#if comboPreview && selectedHand.length >= 2 && previewCard}
          <div class="combo-badge {comboPreview.kind}">
            {#if comboPreview.kind === 'fusion'}
              ⚡ FUSIÓN → {previewCard.name}
            {:else if comboPreview.kind === 'equip'}
              🛡 EQUIPO (+{comboPreview.equipBonus})
            {:else}
              ⚠ No fusiona → queda {previewCard.name}
            {/if}
          </div>
        {/if}
        {#if inspectedCard}
          <strong>{inspectedCard.name}</strong>
          <span class="ins-sub">
            {inspectedCard.type}{inspectedCard.level ? ` · Niv ${inspectedCard.level}` : ''} · #{inspectedCard.id}
          </span>
          {#if inspectedCard.category === 'monster'}
            {@const fm = getFieldMod(view.terrain, inspectedCard.type)}
            <div class="ins-stats">
              <span>ATK {(inspectedCard.atk ?? 0) + fm}{fm ? (fm > 0 ? ' ▲' : ' ▼') : ''}</span>
              <span>DEF {(inspectedCard.def ?? 0) + fm}</span>
            </div>
          {/if}
        {/if}
      </div>

      <div class="stars">
        {#if previewCard && previewCard.stars.length === 2}
          {#each previewCard.stars as s}
            <button
              class="star-btn"
              class:active={chosenStar === s}
              onclick={() => (chosenStar = s)}
            >
              ★ {s}
            </button>
          {/each}
        {:else if inspectedCard && inspectedCard.stars.length === 2}
          <div class="star-readonly">★ {inspectedCard.stars.join(' / ')}</div>
        {:else}
          <div class="star-readonly">Sin Guardian Star</div>
        {/if}
      </div>

      <div class="field-card-box">
        <div class="field-mini">
          {#if terrainMeta.spellId}
            <CardView cardId={terrainMeta.spellId} {useArtwork} compact />
          {:else}
            <div class="no-field">NORM</div>
          {/if}
        </div>
        <div class="field-txt">
          <strong>{terrainMeta.label}</strong>
          <span>{terrainMeta.desc}</span>
        </div>
      </div>

      <div class="log-box">
        {#each view.log.slice(-4).reverse() as entry}
          <div class="log-line {entry.kind}">{entry.text}</div>
        {/each}
      </div>
    </aside>
  </main>

  {#if showQr || view.status === 'waiting'}
    <QrModal
      roomCode={view.roomCode}
      {shareUrl}
      waiting={view.status === 'waiting'}
      onClose={() => (showQr = false)}
    />
  {/if}

  {#if view.status === 'finished'}
    <div class="end-backdrop">
      <div class="end-card">
        <div class="end-eyebrow">{view.winReason?.toUpperCase()}</div>
        <h2 class:win={didIWin}>{didIWin ? '¡VICTORIA!' : 'DERROTA'}</h2>
        <p>{view.log[view.log.length - 1]?.text ?? ''}</p>
        <div class="end-btns">
          <button class="btn btn-gold" onclick={() => onSend({ type: 'rematch' })}>Revancha</button>
          <button class="btn" onclick={onLeave}>Volver al Lobby</button>
        </div>
      </div>
    </div>
  {/if}
</div>

<style>
  .arena-root {
    height: 100dvh;
    width: 100vw;
    overflow: hidden;
    display: grid;
    grid-template-rows: 44px minmax(0, 1fr);
  }
  header {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 10px;
    padding: 0 12px;
    background: rgba(6, 5, 10, 0.88);
    border-bottom: 1px solid var(--gold-dim);
  }
  .h-left,
  .h-right,
  .h-mid {
    display: flex;
    align-items: center;
    gap: 7px;
  }
  .room-tag {
    font-family: ui-monospace, SFMono-Regular, monospace;
    font-size: 12px;
    font-weight: 800;
    color: var(--gold);
  }
  .mod-pill {
    font-size: 9.5px;
    font-weight: 800;
    padding: 2px 6px;
    border-radius: 999px;
    border: 1px solid var(--gold-dim);
    color: var(--muted);
  }
  .status-pill {
    font-size: 11px;
    font-weight: 800;
    padding: 3px 11px;
    border-radius: 999px;
    border: 1px solid rgba(255, 255, 255, 0.2);
  }
  .status-pill.my {
    background: rgba(56, 211, 153, 0.2);
    border-color: #34d399;
    color: #a7f3d0;
  }
  .status-pill.opp {
    background: rgba(251, 113, 133, 0.16);
    border-color: #fb7185;
    color: #fecdd3;
  }
  .status-pill.wait {
    background: rgba(228, 181, 82, 0.2);
    border-color: var(--gold);
    color: #fde68a;
  }
  .status-pill.win {
    background: #16a34a;
    color: #fff;
  }
  .status-pill.lose {
    background: #dc2626;
    color: #fff;
  }

  .shell {
    display: grid;
    grid-template-columns: minmax(0, 1fr) 264px;
    gap: 10px;
    padding: 8px 12px;
    min-height: 0;
    height: 100%;
  }
  .play-col {
    display: grid;
    grid-template-rows: 32px minmax(0, 1fr) 32px minmax(112px, 19vh);
    gap: 6px;
    min-height: 0;
    min-width: 0;
  }
  .hud {
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding: 0 12px;
    border-radius: 8px;
    background: var(--panel);
    border: 1px solid var(--gold-dim);
  }
  .hud-name {
    display: flex;
    align-items: center;
    gap: 8px;
    font-size: 12px;
    font-weight: 700;
  }
  .hud-meta {
    font-size: 10.5px;
    color: var(--muted);
    font-weight: 500;
  }
  .conn-dot {
    width: 7px;
    height: 7px;
    border-radius: 50%;
    background: #52525b;
  }
  .conn-dot.on {
    background: #4ade80;
  }
  .seal-pill {
    font-size: 10px;
    background: rgba(250, 204, 21, 0.2);
    border: 1px solid #facc15;
    padding: 0 5px;
    border-radius: 4px;
  }
  .lp-group {
    display: flex;
    align-items: center;
    gap: 8px;
  }
  .lp-bar {
    width: 110px;
    height: 7px;
    border-radius: 999px;
    background: rgba(255, 255, 255, 0.08);
    overflow: hidden;
  }
  .lp-fill {
    height: 100%;
    background: linear-gradient(90deg, #e4b552, #fde68a);
    transition: width 0.25s ease;
  }
  .lp-fill.opp {
    background: linear-gradient(90deg, #a855f7, #f43f5e);
  }
  .lp-num {
    font-size: 16px;
    font-weight: 900;
    font-variant-numeric: tabular-nums;
    min-width: 44px;
    text-align: right;
  }
  .opp-c {
    color: #fda4af;
  }
  .me-c {
    color: var(--gold);
  }

  .board {
    background: var(--mat-bg);
    border: 1.5px solid var(--accent);
    border-radius: 12px;
    box-shadow: inset 0 0 40px rgba(0, 0, 0, 0.55), 0 0 28px var(--terrain-glow);
    padding: 7px 10px;
    display: grid;
    grid-template-rows: minmax(0, 0.85fr) minmax(0, 1.15fr) 26px minmax(0, 1.15fr) minmax(0, 0.85fr);
    gap: 5px;
    min-height: 0;
  }
  .lane {
    display: grid;
    grid-template-columns: repeat(5, minmax(0, 1fr));
    gap: 8px;
    min-height: 0;
    height: 100%;
  }
  .slot {
    position: relative;
    height: 100%;
    min-height: 0;
    border-radius: 7px;
    border: 1px dashed var(--slot-border);
    background: var(--slot-bg);
    display: flex;
    align-items: center;
    justify-content: center;
  }
  .slot.mt {
    border-style: solid;
    border-color: rgba(168, 130, 255, 0.28);
  }
  .slot.targetable {
    border-color: #fb7185;
    box-shadow: inset 0 0 18px rgba(251, 113, 133, 0.35);
  }
  .slot.atk-selected {
    border-color: #facc15;
    box-shadow: inset 0 0 18px rgba(250, 204, 21, 0.35);
  }
  .slot.placeable {
    border-color: rgba(74, 222, 128, 0.55);
  }
  .slot-hint {
    font-size: 9px;
    color: rgba(255, 255, 255, 0.16);
    font-weight: 700;
  }
  .empty-place-btn {
    cursor: pointer;
    width: 90%;
    height: 82%;
    border-radius: 6px;
    border: 1px dashed #4ade80;
    background: rgba(74, 222, 128, 0.12);
    color: #bbf7d0;
    font-size: 10px;
    font-weight: 800;
  }
  .divider {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 10px;
    padding: 0 10px;
    border-radius: 6px;
    background: rgba(0, 0, 0, 0.5);
    border: 1px solid rgba(255, 255, 255, 0.12);
    font-size: 10.5px;
    overflow: hidden;
  }
  .divider strong {
    color: var(--accent);
  }
  .log-inline {
    color: #fde68a;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
    max-width: 48%;
  }
  .direct-btn {
    cursor: pointer;
    padding: 2px 12px;
    border-radius: 999px;
    border: 1px solid #fb7185;
    background: rgba(244, 63, 94, 0.35);
    color: #fff;
    font-size: 10.5px;
    font-weight: 900;
    animation: pulse 1s infinite;
  }
  @keyframes pulse {
    0%, 100% { filter: brightness(1); }
    50% { filter: brightness(1.3); }
  }

  .card-unit {
    position: relative;
    height: 92%;
    aspect-ratio: 813 / 1185;
    max-width: 92%;
    padding: 0;
    border: none;
    background: transparent;
    border-radius: 4px;
    box-shadow: 0 4px 12px rgba(0, 0, 0, 0.72);
    cursor: pointer;
    transition: transform 0.2s ease, opacity 0.15s ease;
  }
  .card-unit.spent {
    opacity: 0.72;
  }
  /* DEFENSE = unmistakable horizontal 90deg rotation */
  .card-unit.def {
    transform: rotate(90deg) scale(0.84);
  }
  .card-unit.def:hover {
    transform: rotate(90deg) scale(0.9);
  }
  .mode-chip {
    position: absolute;
    top: -5px;
    left: 50%;
    transform: translateX(-50%);
    font-size: 7.5px;
    font-weight: 900;
    padding: 0 4px;
    border-radius: 3px;
    background: #7c2d12;
    color: #fed7aa;
    border: 1px solid #fb923c;
    pointer-events: none;
  }
  .mode-chip.def {
    background: #1e3a8a;
    color: #bfdbfe;
    border-color: #60a5fa;
  }
  .stat-pill {
    position: absolute;
    bottom: -5px;
    left: 50%;
    transform: translateX(-50%);
    background: rgba(8, 7, 11, 0.95);
    border: 1px solid rgba(255, 255, 255, 0.24);
    border-radius: 4px;
    padding: 0 4px;
    font-size: 9px;
    font-weight: 800;
    white-space: nowrap;
    color: #fff;
    pointer-events: none;
  }
  .stat-pill.buff {
    color: var(--buff);
    border-color: rgba(56, 211, 153, 0.6);
  }
  .stat-pill.debuff {
    color: var(--debuff);
    border-color: rgba(251, 113, 133, 0.6);
  }

  .hand-dock {
    display: grid;
    grid-template-columns: minmax(0, 1fr) 152px;
    gap: 8px;
    padding: 6px 10px;
    border-radius: 10px;
    background: var(--panel);
    border: 1px solid var(--gold-dim);
    min-height: 0;
  }
  .hand-row {
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 10px;
    height: 100%;
    min-height: 0;
  }
  .hand-card {
    position: relative;
    height: 100%;
    aspect-ratio: 813 / 1185;
    padding: 0;
    background: transparent;
    border: none;
    cursor: pointer;
    transition: transform 0.14s ease;
    border-radius: 5px;
  }
  .hand-card:hover {
    transform: translateY(-6px) scale(1.04);
    z-index: 5;
  }
  .hand-card.sel {
    transform: translateY(-8px) scale(1.05);
    z-index: 6;
    box-shadow: 0 0 0 2px var(--accent), 0 8px 20px var(--terrain-glow);
  }
  .ord {
    position: absolute;
    top: -7px;
    right: -7px;
    width: 20px;
    height: 20px;
    border-radius: 50%;
    background: var(--accent);
    color: #0d0904;
    font-weight: 900;
    font-size: 11px;
    display: grid;
    place-items: center;
    border: 2px solid #fff;
    z-index: 8;
  }
  .hand-actions {
    display: flex;
    flex-direction: column;
    justify-content: center;
    gap: 4px;
  }
  .mode-toggle {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 4px;
  }
  .mode-toggle button {
    cursor: pointer;
    font-size: 10.5px;
    font-weight: 800;
    padding: 4px;
    border-radius: 5px;
    border: 1px solid rgba(255, 255, 255, 0.15);
    background: rgba(255, 255, 255, 0.04);
    color: var(--muted);
  }
  .mode-toggle button.active {
    background: rgba(228, 181, 82, 0.22);
    border-color: var(--gold);
    color: var(--gold);
  }
  .sub-act-row {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 4px;
  }
  .tiny {
    font-size: 10.5px;
    padding: 4px 6px;
  }

  aside {
    background: var(--panel);
    border: 1px solid var(--gold-dim);
    border-radius: 10px;
    padding: 8px;
    display: grid;
    grid-template-rows: minmax(0, 1.35fr) auto auto auto auto;
    gap: 6px;
    min-height: 0;
    overflow: hidden;
  }
  .inspector-img-wrap {
    display: grid;
    place-items: center;
    background: rgba(0, 0, 0, 0.42);
    border: 1px solid rgba(255, 255, 255, 0.1);
    border-radius: 8px;
    padding: 6px;
    min-height: 0;
    overflow: hidden;
  }
  .ins-frame {
    height: 100%;
    max-width: 100%;
    aspect-ratio: 813 / 1185;
    display: flex;
    align-items: center;
    justify-content: center;
  }
  .ins-meta {
    background: rgba(255, 255, 255, 0.035);
    border: 1px solid rgba(255, 255, 255, 0.09);
    border-radius: 7px;
    padding: 6px 8px;
    font-size: 11px;
  }
  .combo-badge {
    font-size: 10px;
    font-weight: 800;
    padding: 3px 6px;
    border-radius: 4px;
    margin-bottom: 4px;
  }
  .combo-badge.fusion {
    background: rgba(56, 211, 153, 0.2);
    color: #6ee7b7;
  }
  .combo-badge.equip {
    background: rgba(56, 189, 248, 0.2);
    color: #7dd3fc;
  }
  .combo-badge.fail {
    background: rgba(251, 191, 36, 0.16);
    color: #fde68a;
  }
  .ins-meta strong {
    color: var(--gold);
    display: block;
    font-size: 12px;
  }
  .ins-sub {
    color: var(--muted);
    font-size: 10.5px;
  }
  .ins-stats {
    display: flex;
    justify-content: space-between;
    margin-top: 3px;
    font-weight: 800;
  }
  .stars {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 5px;
  }
  .star-btn {
    cursor: pointer;
    font-size: 10.5px;
    font-weight: 700;
    padding: 5px;
    border-radius: 6px;
    background: rgba(255, 255, 255, 0.04);
    border: 1px solid rgba(255, 255, 255, 0.15);
    color: var(--text);
  }
  .star-btn.active {
    border-color: var(--accent);
    background: rgba(228, 181, 82, 0.18);
    color: var(--accent);
  }
  .star-readonly {
    grid-column: 1 / -1;
    text-align: center;
    font-size: 10px;
    color: var(--muted);
    padding: 4px;
    border: 1px solid rgba(255, 255, 255, 0.08);
    border-radius: 6px;
  }
  .field-card-box {
    display: flex;
    align-items: center;
    gap: 8px;
    background: rgba(0, 0, 0, 0.36);
    border: 1px solid var(--accent);
    border-radius: 7px;
    padding: 5px 7px;
    font-size: 10px;
  }
  .field-mini {
    width: 30px;
    height: 44px;
    flex-shrink: 0;
  }
  .no-field {
    width: 100%;
    height: 100%;
    border: 1px dashed rgba(255, 255, 255, 0.25);
    display: grid;
    place-items: center;
    font-size: 7.5px;
    color: var(--muted);
  }
  .field-txt strong {
    display: block;
    color: var(--accent);
  }
  .field-txt span {
    color: var(--muted);
    line-height: 1.2;
  }
  .log-box {
    display: flex;
    flex-direction: column;
    gap: 3px;
    overflow: hidden;
  }
  .log-line {
    font-size: 9.5px;
    padding: 3px 6px;
    border-left: 2px solid var(--gold-dim);
    background: rgba(0, 0, 0, 0.28);
    color: #e5ded2;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }
  .log-line.fusion {
    border-color: #34d399;
  }
  .log-line.trap {
    border-color: #e879f9;
  }
  .log-line.win {
    border-color: #facc15;
    color: #fef08a;
  }

  .end-backdrop {
    position: fixed;
    inset: 0;
    background: rgba(4, 3, 8, 0.8);
    display: grid;
    place-items: center;
    z-index: 40;
  }
  .end-card {
    width: min(360px, 92vw);
    padding: 24px;
    border-radius: 16px;
    text-align: center;
    background: #14101c;
    border: 2px solid var(--gold);
  }
  .end-eyebrow {
    font-size: 10.5px;
    color: var(--muted);
    letter-spacing: 0.14em;
  }
  .end-card h2 {
    font-size: 32px;
    font-weight: 900;
    color: #fda4af;
    margin: 4px 0;
  }
  .end-card h2.win {
    color: #4ade80;
  }
  .end-card p {
    font-size: 13px;
    color: var(--muted);
    margin-bottom: 16px;
  }
  .end-btns {
    display: flex;
    gap: 10px;
    justify-content: center;
  }
</style>
