<script setup>
defineProps({
  appearance: { type: Object, required: true },
  themes: { type: Array, required: true },
  timezones: { type: Array, required: true },
  dateFormatOptions: { type: Array, required: true },
  timeFormatOptions: { type: Array, required: true }
})

const emit = defineEmits(['set-theme'])
</script>

<template>
  <section id="st-appearance" class="st-card">
    <h2 class="st-h2">Appearance &amp; region</h2>
    <p class="st-muted">Choose how your workspace looks and displays time.</p>

    <div id="st-theme-label" class="st-label">Theme</div>
    <div class="st-themes" role="radiogroup" aria-labelledby="st-theme-label">
      <button
        v-for="t in themes"
        :key="t.value"
        type="button"
        role="radio"
        class="st-theme"
        :class="{ 'is-on': appearance.theme === t.value }"
        :aria-checked="appearance.theme === t.value"
        @click="emit('set-theme', t.value)"
      >
        <span class="st-prev" :class="`is-${t.value}`" aria-hidden="true"><i /><i /><i /></span>
        <span class="st-theme-name"><b class="st-radio" />{{ t.label }}</span>
      </button>
    </div>

    <div class="st-field">
      <label for="st-tz">Timezone</label>
      <div class="st-select">
        <select id="st-tz" v-model="appearance.timezone">
          <option v-for="z in timezones" :key="z.value" :value="z.value">{{ z.label }}</option>
        </select>
        <svg class="st-chev" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m6 9 6 6 6-6" /></svg>
      </div>
    </div>

    <div class="st-row2">
      <div class="st-field">
        <label for="st-date">Date format</label>
        <div class="st-select">
          <select id="st-date" v-model="appearance.dateFormat">
            <option v-for="o in dateFormatOptions" :key="o.value" :value="o.value">{{ o.label }}</option>
          </select>
          <svg class="st-chev" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m6 9 6 6 6-6" /></svg>
        </div>
      </div>
      <div class="st-field">
        <label for="st-time">Time format</label>
        <div class="st-select">
          <select id="st-time" v-model="appearance.timeFormat">
            <option v-for="o in timeFormatOptions" :key="o.value" :value="o.value">{{ o.label }}</option>
          </select>
          <svg class="st-chev" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m6 9 6 6 6-6" /></svg>
        </div>
      </div>
    </div>
    <p class="st-hint">Assignment deadlines follow your selected workspace timezone.</p>
  </section>
</template>
