<script setup>
import { ref, watch, nextTick, computed, onBeforeUnmount } from 'vue'
import { useSubmissionsStore } from '~/stores/students-submissions'

const store = useSubmissionsStore()
const closeBtn = ref(null)

const item = computed(() => store.modalItem)
const fb = computed(() => item.value?.feedback)
const total = computed(() => {
  const r = fb.value?.rubric
  return r ? { score: r.reduce((a, c) => a + c.score, 0), max: r.reduce((a, c) => a + c.max, 0) } : null
})

function onKey(e) {
  if (e.key === 'Escape') store.closeModal()
}

// Esc to close, scroll lock, and focus the close button when a modal opens
watch(
  () => store.modalType,
  async (type) => {
    if (type) {
      document.addEventListener('keydown', onKey)
      document.body.style.overflow = 'hidden'
      await nextTick()
      closeBtn.value?.focus()
    } else {
      document.removeEventListener('keydown', onKey)
      document.body.style.overflow = ''
    }
  }
)

onBeforeUnmount(() => {
  document.removeEventListener('keydown', onKey)
  document.body.style.overflow = ''
})
</script>

<template>
  <Teleport to="body">
    <!-- ========== Modals ========== -->
    <Transition name="modal">
      <div v-if="store.modalType" class="modal-backdrop" @click.self="store.closeModal">
        <!-- Details modal -->
        <div
          v-if="store.modalType === 'details'"
          class="modal"
          role="dialog"
          aria-modal="true"
          aria-labelledby="m-title"
        >
          <button ref="closeBtn" class="modal-close" aria-label="Close" @click="store.closeModal">✕</button>

          <h3 id="m-title">{{ item.assignment }}</h3>
          <p class="muted">{{ item.course }}</p>

          <dl>
            <dt>Submitted</dt>
            <dd>{{ store.fmtDate(item.submittedAt) }}, {{ store.fmtTime(item.submittedAt) }}</dd>

            <dt>File</dt>
            <dd>{{ item.file }} <span class="muted">· {{ item.size }}</span></dd>

            <dt>Status</dt>
            <dd><span class="pill" :class="store.toneOf(item.status)">{{ item.status }}</span></dd>

            <template v-if="item.grade">
              <dt>Grade</dt>
              <dd>{{ item.grade }}</dd>
            </template>
          </dl>

          <div class="modal-actions">
            <button v-if="item.feedback" class="btn" @click="store.openFeedback(item)">View feedback</button>
            <button v-if="item.file" class="btn" @click="store.openPreview(item)">Preview document</button>
            <button class="btn" @click="store.download(item)">Download</button>
            <button class="btn" @click="store.closeModal">Close</button>
          </div>
        </div>

        <!-- Feedback modal -->
        <div
          v-else-if="store.modalType === 'feedback' && fb"
          class="modal wide"
          role="dialog"
          aria-modal="true"
          aria-labelledby="m-title"
        >
          <button ref="closeBtn" class="modal-close" aria-label="Close" @click="store.closeModal">✕</button>

          <h3 id="m-title">Feedback · {{ item.assignment }}</h3>
          <p class="muted">
            {{ item.course }} · {{ fb.instructor }} · {{ store.fmtDate(fb.date) }}
          </p>

          <div v-if="item.grade" class="grade-big">
            <span>{{ item.grade }}</span>
            <small class="muted">Final grade</small>
          </div>

          <h4>Instructor comment</h4>
          <p class="comment" :class="{ warn: item.status === 'Needs Revision' }">{{ fb.comment }}</p>

          <template v-if="fb.rubric">
            <h4>Rubric &amp; Course Outcomes</h4>
            <ul class="rubric">
              <li v-for="r in fb.rubric" :key="r.criterion">
                <span class="rubric-label">
                  <small v-if="r.courseOutcome" class="co-tag" :title="r.courseOutcomeLabel">{{ r.courseOutcome }}</small>
                  <span>{{ r.criterion }}</span>
                </span>
                <div class="bar"><i :style="{ width: (r.score / r.max) * 100 + '%' }" /></div>
                <b>{{ r.score }}/{{ r.max }}</b>
              </li>
              <li class="total">
                <span>Total</span><span /><b>{{ total.score }}/{{ total.max }}</b>
              </li>
            </ul>
          </template>

          <template v-if="fb.revise">
            <h4>Before you resubmit</h4>
            <ul class="checklist">
              <li v-for="r in fb.revise" :key="r">{{ r }}</li>
            </ul>
          </template>

          <div class="modal-actions">
            <button class="btn" @click="store.download(item)">Download my file</button>
            <button class="btn" @click="store.closeModal">Close</button>
          </div>
        </div>
      </div>
    </Transition>

    <!-- ========== Toast ========== -->
    <Transition name="toast">
      <div v-if="store.toast" class="toast" role="status">{{ store.toast }}</div>
    </Transition>
  </Teleport>
</template>

<style scoped>
.modal-backdrop {
  position: fixed;
  inset: 0;
  z-index: 100;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 20px;
  background: rgba(15, 23, 42, 0.35);
}
.modal {
  position: relative;
  width: min(460px, 100%);
  padding: 22px;
  border: 1px solid #e6e8ef;
  border-radius: 14px;
  background: #fff;
  box-shadow: 0 18px 40px rgba(15, 23, 42, 0.18);
  color: #0f172a;
}
.modal.wide { max-width: 520px; max-height: 88vh; overflow-y: auto; }
.modal-close {
  position: absolute;
  top: 14px;
  right: 14px;
  border: 0;
  background: transparent;
  color: #64748b;
  font-size: 16px;
  cursor: pointer;
}
.modal h3 { margin: 0 24px 4px 0; font-size: 17px; font-weight: 700; }
.modal h4 { font-size: 12px; text-transform: uppercase; letter-spacing: .04em; color: #64748b; margin: 18px 0 8px; }
.muted { color: #64748b; font-size: 12.5px; margin: 0; }
.modal dl { display: grid; grid-template-columns: 100px 1fr; gap: 10px 14px; margin: 16px 0; font-size: 13px; }
.modal dt { color: #64748b; }
.modal dd { margin: 0; font-weight: 500; }
.modal-actions { display: flex; flex-wrap: wrap; gap: 8px; justify-content: flex-end; margin-top: 18px; }
.modal-actions .btn {
  min-height: 36px;
  padding: 0 14px;
  border: 1px solid #e3e6ee;
  border-radius: 6px;
  background: #fff;
  color: #0f172a;
  font: inherit;
  font-size: 12px;
  font-weight: 500;
  cursor: pointer;
}
.modal-actions .btn:hover { background: #f6f7fb; border-color: #cbd5e1; }
.pill {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  padding: 4px 10px;
  border-radius: 999px;
  font-size: 11px;
  font-weight: 600;
}
.pill.green { background: #d9f2ea; color: #1f7a5c; }
.pill.amber { background: #fdebc0; color: #b7791f; }
.grade-big { display: flex; align-items: baseline; gap: 10px; margin-top: 14px; }
.grade-big span { font-size: 30px; font-weight: 700; color: #1f9d63; }
.comment { font-size: 13px; line-height: 1.55; background: #f6f7fb; border-radius: 10px; padding: 12px 14px; }
.comment.warn { background: #fff7e6; color: #7a4a12; }
.rubric { list-style: none; padding: 0; margin: 0; display: grid; gap: 10px; }
.rubric li { display: grid; grid-template-columns: minmax(145px, 1.2fr) 1fr 56px; align-items: center; gap: 12px; font-size: 12.5px; }
.rubric-label { display: flex; align-items: center; gap: 6px; min-width: 0; }
.co-tag { padding: 2px 6px; border-radius: 5px; background: #eceefe; color: #312e81; font-size: 10px; font-weight: 700; flex: none; }
.rubric .bar { height: 6px; background: #eceef5; border-radius: 99px; overflow: hidden; }
.rubric .bar i { display: block; height: 100%; background: #1f9d63; border-radius: 99px; }
.rubric b { text-align: right; }
.rubric .total { border-top: 1px solid #e8ebf2; padding-top: 10px; }
.checklist { padding-left: 18px; font-size: 13px; display: grid; gap: 6px; }
.toast {
  position: fixed;
  bottom: 24px;
  left: 50%;
  transform: translateX(-50%);
  max-width: calc(100% - 32px);
  background: #14161f;
  color: #fff;
  font-size: 12.5px;
  padding: 10px 16px;
  border-radius: 9px;
  z-index: 120;
}
.toast-enter-active, .toast-leave-active { transition: opacity .2s, transform .2s; }
.toast-enter-from, .toast-leave-to { opacity: 0; transform: translate(-50%, 8px); }
.modal-enter-active, .modal-leave-active { transition: opacity .18s ease; }
.modal-enter-active .modal, .modal-leave-active .modal { transition: transform .18s ease; }
.modal-enter-from, .modal-leave-to { opacity: 0; }
.modal-enter-from .modal, .modal-leave-to .modal { transform: translateY(10px) scale(.98); }

:root[data-theme="dark"] .modal {
  background: #151b28;
  border-color: #262e40;
  color: #e8ecf4;
}
:root[data-theme="dark"] .modal h4,
:root[data-theme="dark"] .muted,
:root[data-theme="dark"] .modal dt,
:root[data-theme="dark"] .modal-close {
  color: #8f9bb3;
}
:root[data-theme="dark"] .modal-actions .btn {
  background: #1c2332;
  border-color: #2a3347;
  color: #e8ecf4;
}
:root[data-theme="dark"] .modal-actions .btn:hover {
  background: #252e42;
}
:root[data-theme="dark"] .comment {
  background: #1c2332;
  color: #b4bccd;
}
:root[data-theme="dark"] .comment.warn {
  background: rgba(183, 121, 31, 0.18);
  color: #fcd34d;
}
:root[data-theme="dark"] .rubric .bar {
  background: #262e40;
}
:root[data-theme="dark"] .rubric .total {
  border-top-color: #262e40;
}
:root[data-theme="dark"] .co-tag {
  background: #232b45;
  color: #aab4ff;
}
</style>
