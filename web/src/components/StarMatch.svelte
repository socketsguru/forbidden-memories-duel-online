<script lang="ts">
  import { starBeatenBy, starThatBeats } from '@shared/catalog';
  import { starName } from '../lib/game-data';
  import { t } from '../lib/i18n';
  import StarIcon from './StarIcon.svelte';

  /** Whom a guardian star beats and who beats it, in symbols alone. */
  let { star }: { star: string } = $props();

  const weaker = $derived(starBeatenBy(star));
  const stronger = $derived(starThatBeats(star));
</script>

<span class="match" role="img" aria-label={t.actions.starMatch(starName(weaker), starName(stronger))}>
  <span class="wins"><i>▲</i><StarIcon star={weaker} /></span>
  <span class="loses"><i>▼</i><StarIcon star={stronger} /></span>
</span>

<style>
  .match {
    display: inline-flex;
    gap: 0.5em;
  }
  .match > span {
    display: inline-flex;
    align-items: center;
    gap: 0.18em;
  }
  .wins {
    color: var(--buff);
  }
  .loses {
    color: var(--debuff);
  }
  i {
    font-size: 0.7em;
    font-style: normal;
  }
</style>
