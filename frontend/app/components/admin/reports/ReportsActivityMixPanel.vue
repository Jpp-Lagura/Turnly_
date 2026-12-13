<script setup>
defineProps({
  transactionMix: { type: Array, required: true },
})
</script>

<template>
  <section class="rep-panel" aria-label="Platform Activity Mix">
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
</template>
