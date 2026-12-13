<script setup>
import { ref, computed, onMounted, onBeforeUnmount } from 'vue'
import { ChevronDown, Search } from 'lucide-vue-next'
import { STATUS_FILTERS } from '~/stores/instructor-gradebook'

const props = defineProps({
  course: { type: Object, required: true },
  assignments: { type: Array, required: true },
  displayedAssignments: { type: Array, required: true },
  totalPoints: { type: Number, required: true },
  rows: { type: Array, required: true },
  totalStudents: { type: Number, required: true },
  selectedId: { type: String, default: null },
  search: { type: String, required: true },
  statusFilter: { type: String, required: true },
  assignmentFilter: { type: String, required: true },
  statusMenuOpen: { type: Boolean, required: true },
  assignmentMenuOpen: { type: Boolean, required: true }
})

const emit = defineEmits([
  'update:search',
  'select-row',
  'view-grade',
  'edit-row',
  'set-status-filter',
  'set-assignment-filter',
  'toggle-status-menu',
  'toggle-assignment-menu',
  'close-menus'
])

const toolsRoot = ref(null)

const searchModel = computed({
  get: () => props.search,
  set: (v) => emit('update:search', v)
})

const statusLabel = computed(
  () => STATUS_FILTERS.find((f) => f.key === props.statusFilter)?.label || 'All students'
)

const assignmentLabel = computed(() => {
  if (props.assignmentFilter === 'all') {
    return `${props.assignments.length} assignment${props.assignments.length === 1 ? '' : 's'}`
  }
  return props.assignments.find((a) => a.id === props.assignmentFilter)?.title || 'Assignment'
})

const gridTemplate = computed(() => {
  const assignCols = props.displayedAssignments.map(() => '1.15fr').join(' ')
  return `minmax(180px, 1.8fr) ${assignCols} 1fr .8fr 186px`
})

function formatScoreCell(record, assignment) {
  const entry = record.scores?.[assignment.id]
  if (!entry || entry.status === 'missing') {
    return { text: '—', tone: 'muted' }
  }
  if (entry.status === 'graded' && entry.score != null) {
    return { text: `${entry.score}`, tone: 'normal' }
  }
  if (entry.draftScore != null) {
    return { text: `${entry.draftScore} draft`, tone: 'draft' }
  }
  return { text: '—', tone: 'muted' }
}

function onDocClick(e) {
  if (toolsRoot.value && !toolsRoot.value.contains(e.target)) {
    emit('close-menus')
  }
}

onMounted(() => document.addEventListener('click', onDocClick))
onBeforeUnmount(() => document.removeEventListener('click', onDocClick))
</script>

<template>
  <section class="tl-card tl-gb-card">
    <div class="tl-gb-head">
      <div>
        <h2>{{ course.code }} · All students</h2>
        <p class="tl-gb-sub">
          {{ totalStudents }} students · {{ displayedAssignments.length }} assignment{{ displayedAssignments.length === 1 ? '' : 's' }} · Course total {{ totalPoints }}
        </p>
      </div>

      <div ref="toolsRoot" class="tl-gb-tools">
        <label class="tl-gb-search">
          <Search :size="14" aria-hidden="true" />
          <input v-model.trim="searchModel" type="search" placeholder="Search students..." aria-label="Search students" />
        </label>

        <div class="tl-sort">
          <button
            type="button"
            class="tl-btn"
            :aria-expanded="statusMenuOpen"
            @click="emit('toggle-status-menu')"
          >
            {{ statusLabel }}
            <ChevronDown :size="12" />
          </button>
          <ul v-if="statusMenuOpen" class="tl-menu" role="menu">
            <li v-for="f in STATUS_FILTERS" :key="f.key">
              <button
                type="button"
                role="menuitemradio"
                :aria-checked="statusFilter === f.key"
                :class="{ 'tl-on': statusFilter === f.key }"
                @click="emit('set-status-filter', f.key)"
              >
                {{ f.label }}
              </button>
            </li>
          </ul>
        </div>

        <div class="tl-sort">
          <button
            type="button"
            class="tl-btn"
            :aria-expanded="assignmentMenuOpen"
            @click="emit('toggle-assignment-menu')"
          >
            {{ assignmentLabel }}
            <ChevronDown :size="12" />
          </button>
          <ul v-if="assignmentMenuOpen" class="tl-menu" role="menu">
            <li>
              <button
                type="button"
                role="menuitemradio"
                :aria-checked="assignmentFilter === 'all'"
                :class="{ 'tl-on': assignmentFilter === 'all' }"
                @click="emit('set-assignment-filter', 'all')"
              >
                All assignments ({{ assignments.length }})
              </button>
            </li>
            <li v-for="a in assignments" :key="a.id">
              <button
                type="button"
                role="menuitemradio"
                :aria-checked="assignmentFilter === a.id"
                :class="{ 'tl-on': assignmentFilter === a.id }"
                @click="emit('set-assignment-filter', a.id)"
              >
                {{ a.title }}
              </button>
            </li>
          </ul>
        </div>
      </div>
    </div>

    <div class="tl-gb-table-wrap">
      <div class="tl-gb-table">
        <div class="tl-gb-thead" :style="{ gridTemplateColumns: gridTemplate }">
          <span>Student</span>
          <span v-for="a in displayedAssignments" :key="a.id">{{ a.title }}</span>
          <span>Overall status</span>
          <span>Course</span>
          <span style="text-align: right;">Action</span>
        </div>

        <template v-if="rows.length">
          <div
            v-for="r in rows"
            :key="r.id"
            class="tl-gb-trow"
            :class="{ 'tl-selected': r.id === selectedId }"
            :style="{ gridTemplateColumns: gridTemplate }"
            @click="emit('select-row', r.id)"
          >
            <div class="tl-gb-student">
              <b>{{ r.name }}</b>
              <small>{{ course.code }} · {{ r.section }}</small>
            </div>

            <span
              v-for="a in displayedAssignments"
              :key="a.id"
              class="tl-gb-score"
              :class="{
                'tl-is-draft': formatScoreCell(r, a).tone === 'draft',
                'tl-is-muted': formatScoreCell(r, a).tone === 'muted'
              }"
            >
              {{ formatScoreCell(r, a).text }}
            </span>

            <span>
              <span class="tl-pill" :class="r.statusPill">
                <span class="tl-dot" /> {{ r.statusLabel }}
              </span>
            </span>

            <span class="tl-gb-score" :class="{ 'tl-is-muted': r.coursePct === '—' }">
              {{ r.coursePct }}
            </span>

            <div class="tl-gb-actions">
              <button
                type="button"
                class="tl-btn tl-btn-sm tl-gb-view-btn"
                @click.stop="emit('view-grade', r)"
              >
                View grade
              </button>
              <button
                type="button"
                class="tl-btn tl-btn-dark tl-btn-sm"
                @click.stop="emit('edit-row', r)"
              >
                Edit
              </button>
            </div>
          </div>
        </template>
        <p v-else class="tl-empty">No students match the current filter.</p>
      </div>
    </div>

    <p class="tl-gb-foot">
      Showing {{ rows.length }} of {{ totalStudents }} students · Click View grade for rubric &amp; CO breakdown or Edit for quick scores
    </p>
  </section>
</template>
