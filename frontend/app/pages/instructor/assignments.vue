<script setup>
import { ref, onMounted, onBeforeUnmount } from 'vue'
import { storeToRefs } from 'pinia'
import { ChevronDown, Plus, Search } from 'lucide-vue-next'
import { useInstructorAssignmentsStore, SORTS } from '@/stores/instructor-assignments'
import '@/assets/css/instructor-dashboard.css'
import '@/assets/css/instructor-assignments.css'

definePageMeta({
  middleware: 'auth',
  role: 'instructor',
})

const store = useInstructorAssignmentsStore()
await store.load(true)
const route = useRoute()
if (route.query.create === '1' && store.course?.id) store.openModal('create')
const {
  search, course, stats, tab, counts, sort, sortOpen, visible, progress, footer,
  modal, modalAssignment, modalSubs, toast
} = storeToRefs(store)

const tabs = [['all', 'All assignments'], ['published', 'Published'], ['draft', 'Drafts']]

function primary(a) {
  if (!a.published) store.togglePublish(a.id)
  else store.openModal('submissions', a.id)
}

useEscapeKey(() => {
  store.closeModal()
  store.sortOpen = false
})

const sortRoot = ref(null)
function onClick(e) {
  if (sortRoot.value && !sortRoot.value.contains(e.target)) store.sortOpen = false
}
onMounted(() => document.addEventListener('click', onClick))
onBeforeUnmount(() => document.removeEventListener('click', onClick))
</script>

<template>
  <div class="tl-dashboard">
    <section class="tl-hero">
      <div>
        <h1>Assignments</h1>
        <p>Create, publish, and manage assignments for your students.</p>
      </div>
      <button class="tl-btn tl-btn-dark" :disabled="!course.id" @click="store.openModal('create')"><Plus :size="14" /> Create Assignment</button>
    </section>

    <InstructorCourseBanner :course="course" @manage="store.openModal('course')" />

    <InstructorStatsGrid :stats="stats" />

    <div class="tl-toolbar">
      <nav class="tl-tabs" aria-label="Assignment status">
        <button v-for="[key, label] in tabs" :key="key" :class="{ 'tl-on': tab === key }" @click="store.setTab(key)">
          {{ label }} ({{ counts[key] }})
        </button>
      </nav>
      <label class="tl-assignment-search">
        <Search :size="14" aria-hidden="true" />
        <input v-model.trim="search" type="search" placeholder="Search assignments..." aria-label="Search assignments" />
      </label>
      <div ref="sortRoot" class="tl-sort">
        <button class="tl-btn" :aria-expanded="sortOpen" @click="store.sortOpen = !store.sortOpen">{{ SORTS[sort] }} <ChevronDown :size="12" /></button>
        <ul v-if="sortOpen" class="tl-menu" role="menu">
          <li v-for="(label, key) in SORTS" :key="key">
            <button role="menuitemradio" :aria-checked="sort === key" :class="{ 'tl-on': sort === key }" @click="store.setSort(key)">{{ label }}</button>
          </li>
        </ul>
      </div>
    </div>

    <section class="tl-a-grid">
      <InstructorAssignmentsCard
        v-for="a in visible"
        :key="a.id"
        :assignment="a"
        @primary="primary"
        @edit="(id) => store.openModal('edit', id)"
      />
      <p v-if="!visible.length" class="tl-card tl-empty tl-span">
        {{ search ? `No assignments match “${search}”.` : 'Nothing here yet. Use Create Assignment to add one.' }}
      </p>
    </section>

    <section class="tl-card tl-grading">
      <div>
        <h2>Grading progress</h2>
        <p v-if="progress">
          {{ progress.title }} has {{ progress.count }} submissions ready for feedback.
          <template v-if="progress.draft">{{ progress.draft.name }}'s {{ progress.draft.draftScore }} / {{ progress.points }} is saved as a draft and is not yet visible to the student.</template>
        </p>
        <p v-else>You're all caught up. No submissions are waiting for feedback.</p>
      </div>
      <button v-if="progress" class="tl-btn" @click="store.openModal('submissions', progress.id)">Continue review</button>
    </section>

    <footer class="tl-footer">{{ footer }}</footer>

    <InstructorAssignmentsModals
      :modal="modal"
      :modal-assignment="modalAssignment"
      :modal-subs="modalSubs"
      :course="course"
      :counts="counts"
      :store="store"
    />

    <Transition name="turnly-toast">
      <div v-if="toast" class="tl-toast" role="status">{{ toast }}</div>
    </Transition>
  </div>
</template>
