<script setup>
import { computed } from 'vue'
import { ArrowLeft, BookOpen, Calendar, CheckCircle2, ClipboardList, Clock, GraduationCap, Users } from 'lucide-vue-next'
import { STATUS_META, canSubmitAssignment } from '~/utils/assignments-labels'

definePageMeta({ middleware: 'auth', role: 'student' })

const route = useRoute()
const store = useCoursesStore()
const submissionFlow = useStudentSubmissionFlow()
await store.load(true)

const course = computed(() => store.courseById(route.params.id))

const formatDue = (iso) => {
  if (!iso) return 'TBA'
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return 'TBA'
  return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })
}

const statusLabel = (status) => STATUS_META[status]?.label || 'Pending'
</script>

<template>
  <div class="cd-page">
    <div class="cd-top-nav">
      <NuxtLink to="/student/courses" class="cd-back">
        <ArrowLeft :size="15" />
        Back to My Courses
      </NuxtLink>
    </div>

    <template v-if="course">
      <section class="cd-hero" :class="`cd-hero--${course.theme}`">
        <div class="cd-hero-top">
          <div class="cd-badges">
            <span class="cd-code-pill">{{ course.code }}</span>
            <span class="cd-meta-pill">{{ course.semester }} · {{ course.section }}</span>
          </div>
          <span class="cd-status-pill" :class="course.status === 'completed' ? 'is-done' : ''">
            {{ course.status === 'completed' ? 'Completed' : 'In progress' }}
          </span>
        </div>

        <h1>{{ course.name }}</h1>
        <p class="cd-desc">{{ course.description }}</p>

        <div class="cd-quick-stats">
          <span><GraduationCap :size="14" /> {{ course.instructor }}</span>
          <span><Clock :size="14" /> {{ course.credits }} Credits</span>
          <span><Calendar :size="14" /> {{ course.schedule }}</span>
          <span><Users :size="14" /> {{ course.enrolledCount }} enrolled</span>
        </div>
      </section>

      <div class="cd-grid">
        <div class="cd-col">
          <section class="cd-card">
            <div class="cd-card-head">
              <h2><BookOpen :size="16" /> Course Description &amp; Learning Outcomes</h2>
              <span class="cd-muted">{{ course.outcomes.length }} outcomes</span>
            </div>
            <p class="cd-body-text">{{ course.description }}</p>

            <ol v-if="course.outcomes.length" class="cd-outcomes">
              <li v-for="(outcome, idx) in course.outcomes" :key="idx">
                <span class="cd-co-badge">CO{{ idx + 1 }}</span>
                <span>{{ outcome }}</span>
              </li>
            </ol>
          </section>

          <section class="cd-card">
            <div class="cd-card-head">
              <h2><ClipboardList :size="16" /> Course Assignments</h2>
              <NuxtLink to="/student/assignments" class="cd-link">View all assignments →</NuxtLink>
            </div>

            <ul v-if="course.assignments.length" class="cd-assign-list">
              <li v-for="a in course.assignments" :key="a.id" class="cd-assign-item">
                <div class="cd-assign-main">
                  <div class="cd-assign-top">
                    <strong>{{ a.title }}</strong>
                    <div class="cd-assign-right">
                      <span class="cd-assign-status" :class="`st-${a.status}`">
                        {{ statusLabel(a.status) }}
                      </span>
                      <button
                        v-if="canSubmitAssignment(a.status)"
                        type="button"
                        class="cd-submit-btn"
                        @click="submissionFlow.openSubmission(a)"
                      >
                        {{ a.status === 'needs-revision' ? 'Resubmit' : 'Submit' }}
                      </button>
                    </div>
                  </div>
                  <p v-if="a.description" class="cd-assign-desc">{{ a.description }}</p>
                  <div class="cd-assign-meta">
                    <span>Due {{ formatDue(a.dueDate) }}</span>
                    <span>{{ a.maxPoints }} pts</span>
                    <span v-if="a.rubric?.length">{{ a.rubric.length }} rubric criteria</span>
                    <span v-if="a.fileName">File: {{ a.fileName }}</span>
                    <span v-if="a.score != null" class="cd-score">Score: {{ a.score }} / {{ a.maxPoints }}</span>
                  </div>
                </div>
              </li>
            </ul>
            <p v-else class="cd-empty">No assignments posted for this course yet.</p>
          </section>
        </div>

        <aside class="cd-col">
          <section class="cd-card">
            <div class="cd-card-head">
              <h2><CheckCircle2 :size="16" /> Course Progress</h2>
              <strong>{{ course.progress }}%</strong>
            </div>
            <div class="cd-bar">
              <div class="cd-bar-fill" :style="{ width: `${course.progress}%` }" />
            </div>
            <p class="cd-hint">
              {{ course.pendingCount }} pending assignment{{ course.pendingCount === 1 ? '' : 's' }} remaining.
            </p>
            <div class="cd-actions">
              <NuxtLink to="/student/assignments" class="cd-btn cd-btn-dark">Go to Assignments</NuxtLink>
              <NuxtLink to="/student/grades" class="cd-btn">View Grades</NuxtLink>
            </div>
          </section>

          <section class="cd-card">
            <div class="cd-card-head">
              <h2>Course Details</h2>
            </div>
            <dl class="cd-dl">
              <dt>Course code</dt><dd>{{ course.code }}</dd>
              <dt>Instructor</dt><dd>{{ course.instructor }}</dd>
              <dt v-if="course.instructorDepartment">Department</dt>
              <dd v-if="course.instructorDepartment">{{ course.instructorDepartment }}</dd>
              <dt v-if="course.instructorEmail">Email</dt>
              <dd v-if="course.instructorEmail">{{ course.instructorEmail }}</dd>
              <dt>Semester</dt><dd>{{ course.semester }}</dd>
              <dt>Section</dt><dd>{{ course.section }}</dd>
              <dt>Schedule</dt><dd>{{ course.schedule }}</dd>
              <dt v-if="course.enrollmentCode">Access code</dt>
              <dd v-if="course.enrollmentCode">{{ course.enrollmentCode }}</dd>
            </dl>
          </section>
        </aside>
      </div>
    </template>

    <section v-else class="cd-card cd-not-found">
      <h2>Course not found</h2>
      <p class="cd-muted">This course is unavailable or you are not currently enrolled in it.</p>
      <NuxtLink to="/student/courses" class="cd-btn cd-btn-dark" style="width: auto;">
        Return to My Courses
      </NuxtLink>
    </section>

    <StudentSubmissionFlowHost :flow="submissionFlow" />

    <footer class="cd-foot">Turnly · {{ store.semester || 'Fall 2026' }} · All times shown in local workspace time</footer>
  </div>
</template>

<style scoped>
.cd-page {
  padding: 24px 32px;
  color: #111a2e;
  font-family: "Inter", system-ui, -apple-system, "Segoe UI", sans-serif;
}
.cd-top-nav {
  margin-bottom: 16px;
}
.cd-back {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  font-size: 13px;
  font-weight: 600;
  color: #475569;
  text-decoration: none;
  padding: 7px 12px;
  border-radius: 8px;
  border: 1px solid #e5e8ef;
  background: #fff;
  transition: background-color 0.16s ease, color 0.16s ease, transform 0.16s ease;
}
.cd-back:hover {
  background: #f1f5f9;
  color: #0f172a;
  transform: translateX(-2px);
}

.cd-hero {
  --tint: #eceefe;
  --accent: #111a2e;
  padding: 24px;
  border-radius: 14px;
  background: var(--tint);
  border: 1px solid #e5e8ef;
  margin-bottom: 18px;
  animation: turnlyFadeUp 0.34s cubic-bezier(0.22, 1, 0.36, 1) both;
}
.cd-hero--design { --tint: #ecedfd; --accent: #111a2e; }
.cd-hero--cs     { --tint: #e1f4ee; --accent: #0f8a73; }
.cd-hero--stat   { --tint: #e8eef9; --accent: #5b6bb0; }
.cd-hero--res    { --tint: #ececec; --accent: #111a2e; }
.cd-hero--it     { --tint: #e2f3f2; --accent: #3a8f94; }
.cd-hero--eng    { --tint: #fbeee0; --accent: #b0814b; }

.cd-hero-top {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 12px;
  flex-wrap: wrap;
  margin-bottom: 12px;
}
.cd-badges {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
}
.cd-code-pill {
  padding: 4px 10px;
  border-radius: 7px;
  background: #fff;
  color: var(--accent);
  font-size: 12px;
  font-weight: 700;
}
.cd-meta-pill {
  font-size: 12px;
  font-weight: 600;
  color: #475569;
}
.cd-status-pill {
  padding: 4px 10px;
  border-radius: 999px;
  background: rgba(255, 255, 255, 0.85);
  color: #0f172a;
  font-size: 11.5px;
  font-weight: 600;
}
.cd-status-pill.is-done {
  background: #d9f6e4;
  color: #15803d;
}
.cd-hero h1 {
  margin: 0 0 10px;
  font-size: 26px;
  font-weight: 800;
  letter-spacing: -0.02em;
}
.cd-desc {
  margin: 0 0 16px;
  max-width: 78ch;
  font-size: 14px;
  line-height: 1.6;
  color: #334155;
}
.cd-quick-stats {
  display: flex;
  flex-wrap: wrap;
  gap: 16px;
  font-size: 12.5px;
  font-weight: 600;
  color: #334155;
}
.cd-quick-stats span {
  display: inline-flex;
  align-items: center;
  gap: 6px;
}

.cd-grid {
  display: grid;
  grid-template-columns: minmax(0, 1.7fr) minmax(260px, 1fr);
  gap: 16px;
  align-items: start;
}
.cd-col {
  display: grid;
  gap: 16px;
  min-width: 0;
}
.cd-card {
  background: #fff;
  border: 1px solid #e5e8ef;
  border-radius: 14px;
  padding: 20px;
  animation: turnlyFadeUp 0.38s cubic-bezier(0.22, 1, 0.36, 1) both;
}
.cd-card-head {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 12px;
  margin-bottom: 14px;
}
.cd-card-head h2 {
  margin: 0;
  font-size: 15px;
  font-weight: 700;
  display: inline-flex;
  align-items: center;
  gap: 8px;
}
.cd-muted {
  font-size: 12px;
  color: #64748b;
}
.cd-link {
  font-size: 12px;
  font-weight: 600;
  color: #4f46e5;
  text-decoration: none;
}
.cd-link:hover {
  text-decoration: underline;
}
.cd-body-text {
  margin: 0 0 16px;
  font-size: 13.5px;
  line-height: 1.65;
  color: #475569;
}

.cd-outcomes {
  list-style: none;
  margin: 0;
  padding: 0;
  display: grid;
  gap: 10px;
}
.cd-outcomes li {
  display: flex;
  align-items: flex-start;
  gap: 10px;
  padding: 10px 12px;
  border-radius: 10px;
  background: #f8f9fc;
  border: 1px solid #eef0f6;
  font-size: 13px;
  line-height: 1.5;
  color: #1e293b;
}
.cd-co-badge {
  padding: 2px 7px;
  border-radius: 6px;
  background: #eceefe;
  color: #3730a3;
  font-size: 11px;
  font-weight: 700;
  flex-shrink: 0;
}

.cd-assign-list {
  list-style: none;
  margin: 0;
  padding: 0;
  display: grid;
  gap: 10px;
}
.cd-assign-item {
  padding: 14px;
  border-radius: 10px;
  border: 1px solid #e5e8ef;
  background: #fff;
  transition: background-color 0.16s ease, border-color 0.16s ease;
}
.cd-assign-item:hover {
  background: #f8f9fc;
  border-color: #cbd5e1;
}
.cd-assign-top {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 10px;
  flex-wrap: wrap;
  margin-bottom: 6px;
}
.cd-assign-top strong {
  font-size: 14px;
  font-weight: 700;
}
.cd-assign-right {
  display: inline-flex;
  align-items: center;
  gap: 8px;
}
.cd-submit-btn {
  height: 30px;
  padding: 0 12px;
  border-radius: 7px;
  border: 1px solid var(--color-primary, #0f172a);
  background: var(--color-primary, #0f172a);
  color: var(--color-primary-contrast, #ffffff);
  font: inherit;
  font-size: 11.5px;
  font-weight: 650;
  cursor: pointer;
  transition: background-color 0.14s ease;
}
.cd-submit-btn:hover {
  background: var(--color-primary-hover, #1e293b);
}
.cd-assign-status {
  padding: 3px 9px;
  border-radius: 999px;
  font-size: 11px;
  font-weight: 600;
  background: #eceefe;
  color: #0f172a;
}
.cd-assign-status.st-graded,
.cd-assign-status.st-submitted {
  background: #d9f6e4;
  color: #1f9d63;
}
.cd-assign-status.st-due-soon,
.cd-assign-status.st-late,
.cd-assign-status.st-needs-revision {
  background: #fdf0d2;
  color: #b7791f;
}
.cd-assign-status.st-overdue {
  background: #fde8ea;
  color: #e5484d;
}
.cd-assign-desc {
  margin: 0 0 8px;
  font-size: 12.5px;
  color: #64748b;
  line-height: 1.5;
}
.cd-assign-meta {
  display: flex;
  flex-wrap: wrap;
  gap: 12px;
  font-size: 11.5px;
  color: #64748b;
}
.cd-score {
  color: #15803d;
  font-weight: 700;
}

.cd-bar {
  height: 7px;
  background: #e5e8f0;
  border-radius: 999px;
  overflow: hidden;
}
.cd-bar-fill {
  height: 100%;
  background: #0f172a;
  border-radius: 999px;
  transition: width 0.5s cubic-bezier(0.22, 1, 0.36, 1);
}
.cd-hint {
  margin: 10px 0 14px;
  font-size: 12px;
  color: #64748b;
}
.cd-actions {
  display: grid;
  gap: 8px;
}
.cd-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  height: 38px;
  padding: 0 14px;
  border-radius: 8px;
  border: 1px solid #e5e8ef;
  background: #fff;
  color: #0f172a;
  font-size: 13px;
  font-weight: 600;
  text-decoration: none;
  transition: background-color 0.16s ease, transform 0.14s ease;
}
.cd-btn:hover {
  background: #f1f5f9;
}
.cd-btn:active {
  transform: scale(0.98);
}
.cd-btn-dark {
  background: #0f172a;
  border-color: #0f172a;
  color: #fff;
}
.cd-btn-dark:hover {
  background: #1e293b;
}

.cd-dl {
  display: grid;
  grid-template-columns: 105px 1fr;
  gap: 10px 12px;
  margin: 0;
  font-size: 12.5px;
}
.cd-dl dt {
  color: #64748b;
}
.cd-dl dd {
  margin: 0;
  font-weight: 600;
  color: #0f172a;
  word-break: break-word;
}

.cd-empty,
.cd-not-found {
  text-align: center;
  padding: 28px 18px;
  font-size: 13px;
  color: #64748b;
}
.cd-not-found h2 {
  margin: 0 0 8px;
  color: #0f172a;
}
.cd-foot {
  margin-top: 24px;
  font-size: 11px;
  color: #64748b;
}

:root[data-theme="dark"] .cd-page {
  color: #e8ecf4;
}
:root[data-theme="dark"] .cd-back,
:root[data-theme="dark"] .cd-card,
:root[data-theme="dark"] .cd-assign-item,
:root[data-theme="dark"] .cd-btn {
  background: #151b28;
  border-color: #262e40;
  color: #e8ecf4;
}
:root[data-theme="dark"] .cd-back:hover,
:root[data-theme="dark"] .cd-assign-item:hover,
:root[data-theme="dark"] .cd-btn:hover {
  background: #1c2332;
}
:root[data-theme="dark"] .cd-btn-dark {
  background: #f1f3f9;
  border-color: #f1f3f9;
  color: #0d111a;
}
:root[data-theme="dark"] .cd-hero {
  background: #1c2332;
  border-color: #262e40;
}
:root[data-theme="dark"] .cd-code-pill,
:root[data-theme="dark"] .cd-status-pill {
  background: #151b28;
  color: #e8ecf4;
}
:root[data-theme="dark"] .cd-assign-status {
  background: #232b45;
  color: #e8ecf4;
}
:root[data-theme="dark"] .cd-assign-status.st-graded,
:root[data-theme="dark"] .cd-assign-status.st-submitted {
  background: rgba(76, 201, 160, 0.16);
  color: #4cc9a0;
}
:root[data-theme="dark"] .cd-assign-status.st-due-soon,
:root[data-theme="dark"] .cd-assign-status.st-late,
:root[data-theme="dark"] .cd-assign-status.st-needs-revision {
  background: rgba(246, 173, 85, 0.16);
  color: #fcd34d;
}
:root[data-theme="dark"] .cd-assign-status.st-overdue {
  background: rgba(229, 72, 77, 0.16);
  color: #ff8f94;
}
:root[data-theme="dark"] .cd-meta-pill,
:root[data-theme="dark"] .cd-desc,
:root[data-theme="dark"] .cd-quick-stats,
:root[data-theme="dark"] .cd-body-text,
:root[data-theme="dark"] .cd-assign-desc,
:root[data-theme="dark"] .cd-assign-meta,
:root[data-theme="dark"] .cd-muted,
:root[data-theme="dark"] .cd-hint,
:root[data-theme="dark"] .cd-dl dt,
:root[data-theme="dark"] .cd-foot {
  color: #94a3b8;
}
:root[data-theme="dark"] .cd-dl dd {
  color: #e8ecf4;
}
:root[data-theme="dark"] .cd-outcomes li {
  background: #1c2332;
  border-color: #262e40;
  color: #e8ecf4;
}
:root[data-theme="dark"] .cd-co-badge {
  background: #232b45;
  color: #aab4ff;
}
:root[data-theme="dark"] .cd-bar {
  background: #262e40;
}
:root[data-theme="dark"] .cd-bar-fill {
  background: #f1f3f9;
}

@media (max-width: 900px) {
  .cd-page {
    padding: 18px 16px;
  }
  .cd-grid {
    grid-template-columns: 1fr;
  }
}
</style>
