import { ref, onBeforeUnmount } from 'vue'

export function useToast(duration = 2400) {
  const toast = ref('')
  let timer

  function showToast(message) {
    toast.value = message
    clearTimeout(timer)
    timer = setTimeout(() => {
      toast.value = ''
    }, duration)
  }

  onBeforeUnmount(() => clearTimeout(timer))

  return { toast, showToast }
}
