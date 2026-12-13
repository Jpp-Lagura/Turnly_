import { onMounted, onBeforeUnmount } from 'vue'

export function useEscapeKey(handler) {
  function onKeydown(event) {
    if (event.key === 'Escape') {
      handler(event)
    }
  }

  onMounted(() => window.addEventListener('keydown', onKeydown))
  onBeforeUnmount(() => window.removeEventListener('keydown', onKeydown))
}
