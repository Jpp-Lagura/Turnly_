<script setup>
defineProps({
  submissionBreakdown: { type: Array, required: true },
  outcomeMastery: { type: Array, required: true },
  transactionMix: { type: Array, required: true },
})

function outcomeTone(pct) {
  if (pct >= 85) return 'tone-green'
  if (pct >= 70) return 'tone-indigo'
  return 'tone-amber'
}
</script>

<template>
  <div class="rep-breakdowns">
    <section class="rep-panel">
      <h2 class="rep-panel-title">Submission Status</h2>
      <p class="rep-panel-sub">Distribution across all tracked student work.</p>

      <ul class="rep-bar-list">
        <li v-for="item in submissionBreakdown" :key="item.key">
          <div class="rep-bar-row">
            <span class="rep-bar-name">{{ item.label }}</span>
            <span class="rep-bar-val">{{ item.count }} <span>({{ item.pct }}%)</span></span>
          </div>
          <div class="rep-track">
            <div class="rep-fill" :class="`tone-${item.tone}`" :style="{ width: `${item.pct}%` }" />
          </div>
        </li>
      </ul>
    </section>

    <section class="rep-panel">
      <h2 class="rep-panel-title">Course Outcome Attainment</h2>
      <p class="rep-panel-sub">Weighted scores across graded rubric criteria.</p>

      <div v-if="!outcomeMastery.length" class="rep-empty-box">
        No graded rubric outcome scores in this term yet.
      </div>
      <ul v-else class="rep-bar-list">
        <li v-for="item in outcomeMastery.slice(0, 5)" :key="item.outcome">
          <div class="rep-bar-row">
            <span class="rep-bar-name" :title="item.outcome">{{ item.outcome }}</span>
            <span class="rep-bar-val">{{ item.pct }}%</span>
          </div>
          <div class="rep-track">
            <div class="rep-fill" :class="outcomeTone(item.pct)" :style="{ width: `${item.pct}%` }" />
          </div>
        </li>
      </ul>
    </section>

    <section class="rep-panel">
      <h2 class="rep-panel-title">Platform Activity Mix</h2>
      <p class="rep-panel-sub">Top recorded event categories in selected range.</p>

      <div v-if="!transactionMix.length" class="rep-empty-box">
        No transactions recorded in this date window.
      </div>
      <ul v-else class="rep-bar-list">
        <li v-for="item in transactionMix" :key="item.type">
          <div class="rep-bar-row">
            <span class="rep-bar-name">{{ item.type }}</span>
            <span class="rep-bar-val">{{ item.count }} <span>({{ item.pct }}%)</span></span>
          </div>
          <div class="rep-track">
            <div class="rep-fill tone-blue" :style="{ width: `${item.pct}%` }" />
          </div>
        </li>
      </ul>
    </section>
  </div>
</template>
