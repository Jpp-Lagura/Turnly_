<script setup>
import { unref } from 'vue'

defineProps({
  flow: { type: Object, required: true },
})
</script>

<template>
  <StudentSubmissionUploadModal
    :assignment="unref(flow.activeAssignment)"
    :initial-note="unref(flow.draftNote)"
    :submitting="unref(flow.submitting)"
    @close="flow.closeUpload()"
    @submit="flow.handleUploadSubmit($event)"
  />

  <StudentSubmissionResultModal
    :result="unref(flow.result)"
    :hide-view-submissions="unref(flow.isOnSubmissionsPage)"
    @close="flow.closeResult()"
    @retry="flow.retryFromDenied()"
    @view-submissions="flow.goToSubmissions()"
  />
</template>
