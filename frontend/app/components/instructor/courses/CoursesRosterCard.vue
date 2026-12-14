<script setup>
import { Search } from 'lucide-vue-next'

defineProps({
  selectedCourse: { type: Object, default: null },
  awaiting: { type: Number, required: true },
  search: { type: String, required: true },
  rosterRows: { type: Array, required: true },
  statusMap: { type: Object, required: true }
})

const emit = defineEmits(['update:search', 'open-modal'])
</script>

<template>
  <section class="tl-card tl-roster">
    <template v-if="selectedCourse">
      <div class="tl-roster-head">
        <div>
          <h2>{{ selectedCourse.code }} · Student roster</h2>
          <p class="tl-meta">{{ selectedCourse.students }} enrolled · {{ awaiting }} awaiting report review</p>
        </div>
        <div class="tl-roster-actions">
          <label class="tl-roster-search">
            <Search :size="14" aria-hidden="true" />
            <input
              :value="search"
              type="search"
              placeholder="Search students..."
              aria-label="Search students"
              @input="emit('update:search', $event.target.value.trim())"
            />
          </label>
          <button type="button" class="tl-btn tl-btn-dark" @click="emit('open-modal', 'roster', selectedCourse.id)">Assign / Manage Students</button>
        </div>
      </div>

      <div class="tl-table-wrap">
        <div class="tl-table">
          <div class="tl-thead"><span>Student</span><span>Course</span><span>Status</span></div>
          <div v-for="s in rosterRows" :key="s.id" class="tl-trow" @click="emit('open-modal', 'view-student', s.id)">
            <span><b>{{ s.name }}</b><small>Student · {{ s.section }}</small></span>
            <span class="tl-muted">{{ selectedCourse.code }}</span>
            <span class="tl-trow-status">
              <span class="tl-pill tl-pill-green"><span class="tl-dot" /> Enrolled</span>
            </span>
          </div>
          <p v-if="!rosterRows.length" class="tl-empty">
            {{ search ? `No students match “${search}”.` : 'No students enrolled yet. Use Assign / Manage Students to add one.' }}
          </p>
        </div>
      </div>

      <p class="tl-foot">
        Showing {{ rosterRows.length }} of {{ selectedCourse.students }} students ·
        <button type="button" class="tl-link" @click="emit('open-modal', 'roster', selectedCourse.id)">View full roster →</button>
      </p>
    </template>
    <p v-else class="tl-empty">Select a course to see its student roster.</p>
  </section>
</template>
