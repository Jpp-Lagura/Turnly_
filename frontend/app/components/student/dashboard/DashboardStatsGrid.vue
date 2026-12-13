<script setup>
defineProps({
  totalCount: { type: Number, required: true },
  courseCount: { type: Number, required: true },
  pendingCount: { type: Number, required: true },
  pendingSub: { type: String, required: true },
  submittedCount: { type: Number, required: true },
  gradedCount: { type: Number, required: true },
  averageGrade: { type: Number, default: null }
})
</script>

<template>
  <section class="stats-grid">
    <div class="stat-card stat-indigo">
      <div class="stat-top">
        <span class="stat-label">Total Assignments</span>
        <span class="stat-icon icon-purple-soft">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
            <rect x="9" y="2" width="6" height="4" rx="1" />
            <path d="M9 4H6a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V6a2 2 0 0 0-2-2h-3" />
          </svg>
        </span>
      </div>
      <div class="stat-number">{{ totalCount }}</div>
      <div class="stat-sub">Across {{ courseCount }} course{{ courseCount === 1 ? '' : 's' }}</div>
    </div>

    <div class="stat-card stat-amber">
      <div class="stat-top">
        <span class="stat-label">Pending</span>
        <span class="stat-icon icon-purple-soft">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
            <circle cx="12" cy="12" r="10" />
            <polyline points="12 6 12 12 16 14" />
          </svg>
        </span>
      </div>
      <div class="stat-number">{{ pendingCount }}</div>
      <div class="stat-sub">{{ pendingSub }}</div>
    </div>

    <div class="stat-card stat-green">
      <div class="stat-top">
        <span class="stat-label">Submitted</span>
        <span class="stat-icon icon-purple-soft">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
            <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
            <polyline points="14 2 14 8 20 8" />
          </svg>
        </span>
      </div>
      <div class="stat-number">{{ submittedCount }}</div>
      <div class="stat-sub">Awaiting feedback</div>
    </div>

    <div class="stat-card stat-green">
      <div class="stat-top">
        <span class="stat-label">Graded</span>
        <span class="stat-icon icon-green-soft">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
            <path d="M12 2l3 7h7l-5.5 4.5L18 21l-6-4-6 4 1.5-7.5L2 9h7z" />
          </svg>
        </span>
      </div>
      <div class="stat-number">{{ gradedCount }}</div>
      <div class="stat-sub">
        {{ averageGrade !== null ? `${averageGrade}% average grade` : 'No grades yet' }}
      </div>
    </div>
  </section>
</template>
