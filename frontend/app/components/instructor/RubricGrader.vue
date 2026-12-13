<script setup>
import { computed } from 'vue'
import { evaluateRubricEntry, outcomeShortTag, sumRubricMax } from '~/utils/rubrics'

const props = defineProps({
  modelValue: { type: Array, required: true },
  title: { type: String, default: 'Grading rubric' },
  readonly: { type: Boolean, default: false },
})

const emit = defineEmits(['update:modelValue'])

const summary = computed(() => evaluateRubricEntry(props.modelValue))
const maxTotal = computed(() => sumRubricMax(props.modelValue))

function updateRow(idx, val) {
  const next = props.modelValue.map((r, i) => (i === idx ? { ...r, score: val } : r))
  emit('update:modelValue', next)
}
</script>

<template>
  <div class="tl-rubric-grade">
    <div class="tl-rubric-grade-head">
      <b>{{ title }}</b>
      <span class="tl-muted">{{ modelValue.length }} criteria · {{ maxTotal }} pts</span>
    </div>

    <div v-for="(row, idx) in modelValue" :key="row.criterionId || idx" class="tl-rubric-item">
      <div class="tl-rubric-item-info">
        <div class="tl-rubric-item-title">
          <span class="tl-co-tag" :title="row.courseOutcome">{{ outcomeShortTag(row.courseOutcome) }}</span>
          <span>{{ row.criterion }}</span>
        </div>
        <small v-if="row.description" class="tl-rubric-item-desc">{{ row.description }}</small>
      </div>

      <div class="tl-rubric-item-score">
        <input
          v-if="!readonly"
          :value="row.score"
          class="tl-input"
          type="number"
          min="0"
          :max="row.maxScore"
          step="any"
          placeholder="0"
          :aria-label="`${row.criterion} (${row.courseOutcome}) score out of ${row.maxScore}`"
          @input="updateRow(idx, $event.target.value === '' ? '' : Number($event.target.value))"
        />
        <strong v-else>{{ row.score === '' ? '—' : row.score }}</strong>
        <span>/ {{ row.maxScore }}</span>
      </div>
    </div>

    <div class="tl-rubric-total">
      <span>Total rubric score</span>
      <span>{{ summary.anyFilled ? summary.total : '—' }} / {{ maxTotal }}</span>
    </div>
  </div>
</template>
