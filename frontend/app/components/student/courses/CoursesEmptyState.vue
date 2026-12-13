<script setup>
const emit = defineEmits(['browse', 'contact'])
</script>

<template>
  <section class="empty-state">
    <div class="empty-state__icon">
      <svg width="30" height="30" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
        <path d="M2 4h6a4 4 0 0 1 4 4v12a3 3 0 0 0-3-3H2z" /><path d="M22 4h-6a4 4 0 0 0-4 4v12a3 3 0 0 1 3-3h7z" />
      </svg>
    </div>
    <h2>No courses enrolled</h2>
    <p>
      Your next chapter starts here. Once you're enrolled, your courses,
      assignments, and progress will appear in this space.
    </p>
    <div class="empty-state__actions">
      <button class="empty-btn empty-btn--primary" type="button" @click="emit('contact')">
        Contact academic advisor
      </button>
      <button class="empty-btn empty-btn--ghost" type="button" @click="emit('contact')">
        Contact advisor
      </button>
    </div>
    <small>Already registered? Allow up to 24 hours for your courses to sync.</small>
  </section>
</template>

<style scoped>
.empty-state {
  display: flex;
  flex-direction: column;
  align-items: center;
  text-align: center;
  margin-top: 20px;
  padding: 72px 24px 64px;
  background: #fff;
  border: 1px solid #eef0f6;
  border-radius: 16px;
}
.empty-state__icon {
  width: 72px;
  height: 72px;
  display: flex;
  align-items: center;
  justify-content: center;
  margin-bottom: 20px;
  border-radius: 18px;
  background: #eceefe;
  color: #000000;
}
.empty-state h2 {
  margin: 0 0 8px;
  font-size: 18px;
  font-weight: 700;
  color: #0f172a;
}
.empty-state p {
  max-width: 420px;
  margin: 0 0 22px;
  font-size: 13px;
  line-height: 1.6;
  color: #64748b;
}
.empty-state__actions {
  display: flex;
  flex-wrap: wrap;
  justify-content: center;
  gap: 10px;
  margin-bottom: 18px;
}
.empty-btn {
  padding: 9px 16px;
  border-radius: 8px;
  font-size: 13px;
  font-weight: 600;
  cursor: pointer;
}
.empty-btn--primary {
  background: #000;
  color: #fff;
  border: 1px solid #000;
}
.empty-btn--primary:hover { background: #1e293b; }
.empty-btn--ghost {
  background: #fff;
  color: #0f172a;
  border: 1px solid #e2e8f0;
}
.empty-btn--ghost:hover { background: #f8fafc; }
.empty-state small {
  font-size: 11px;
  color: #94a3b8;
}

:root[data-theme="dark"] .empty-state {
  background: #151b28;
  border-color: #262e40;
}
:root[data-theme="dark"] .empty-state__icon {
  background: #232b45;
  color: #e8ecf4;
}
:root[data-theme="dark"] .empty-state h2 {
  color: #e8ecf4;
}
:root[data-theme="dark"] .empty-state p,
:root[data-theme="dark"] .empty-state small {
  color: #8f9bb3;
}
:root[data-theme="dark"] .empty-btn--primary {
  background: #f1f3f9;
  color: #0d111a;
  border-color: #f1f3f9;
}
:root[data-theme="dark"] .empty-btn--ghost {
  background: #1c2332;
  color: #e8ecf4;
  border-color: #2a3347;
}
</style>
