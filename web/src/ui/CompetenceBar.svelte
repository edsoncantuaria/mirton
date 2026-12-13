<script lang="ts">
  import { competenceLabel, shiftCompetence } from "../ui";

  let {
    competence,
    setCompetence,
  }: { competence: string; setCompetence: (c: string) => void } = $props();
</script>

<div class="toolbar">
  <button
    class="btn"
    onclick={() => setCompetence(shiftCompetence(competence, -1))}>‹</button
  >
  <strong>{competenceLabel(competence)}</strong>
  <button
    class="btn"
    onclick={() => setCompetence(shiftCompetence(competence, 1))}>›</button
  >
  <span class="spacer"></span>
</div>
