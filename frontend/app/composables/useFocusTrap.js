import { nextTick, onBeforeUnmount, watch } from 'vue'

const FOCUSABLE_SELECTOR = [
  'a[href]',
  'button:not([disabled])',
  'input:not([disabled]):not([type="hidden"])',
  'select:not([disabled])',
  'textarea:not([disabled])',
  '[tabindex]:not([tabindex="-1"])',
].join(', ')

/**
 * Traps keyboard Tab navigation inside a modal/drawer container, dismisses on Escape,
 * focuses an initial control when opened, and restores focus to the trigger when closed.
 */
export function useFocusTrap(containerRef, isOpenRef, options = {}) {
  let previousFocusedElement = null
  let active = false

  function getFocusableElements() {
    const root = containerRef.value
    if (!root) return []
    return Array.from(root.querySelectorAll(FOCUSABLE_SELECTOR)).filter(
      (el) => !el.hasAttribute('disabled') && el.getAttribute('aria-hidden') !== 'true' && el.offsetParent !== null
    )
  }

  function handleKeydown(event) {
    if (!active) return

    if (event.key === 'Escape') {
      if (options.onClose) {
        event.preventDefault()
        event.stopPropagation()
        options.onClose()
      }
      return
    }

    if (event.key !== 'Tab') return
    const focusables = getFocusableElements()
    if (!focusables.length) {
      event.preventDefault()
      return
    }

    const first = focusables[0]
    const last = focusables[focusables.length - 1]
    const current = document.activeElement

    if (event.shiftKey) {
      if (current === first || !containerRef.value?.contains(current)) {
        event.preventDefault()
        last.focus()
      }
    } else if (current === last || !containerRef.value?.contains(current)) {
      event.preventDefault()
      first.focus()
    }
  }

  function activate() {
    if (!import.meta.client || active) return
    previousFocusedElement = document.activeElement instanceof HTMLElement ? document.activeElement : null
    active = true
    window.addEventListener('keydown', handleKeydown, true)

    nextTick(() => {
      const root = containerRef.value
      if (!root) return
      const preferred = options.initialFocusSelector ? root.querySelector(options.initialFocusSelector) : null
      if (preferred instanceof HTMLElement) {
        preferred.focus()
        return
      }
      const focusables = getFocusableElements()
      if (focusables.length) {
        focusables[0].focus()
      } else {
        root.setAttribute('tabindex', '-1')
        root.focus()
      }
    })
  }

  function deactivate(restore = true) {
    if (!import.meta.client || !active) return
    active = false
    window.removeEventListener('keydown', handleKeydown, true)

    if (restore && previousFocusedElement && document.contains(previousFocusedElement)) {
      const toFocus = previousFocusedElement
      previousFocusedElement = null
      nextTick(() => toFocus.focus())
    } else {
      previousFocusedElement = null
    }
  }

  watch(
    () => Boolean(isOpenRef.value),
    (open) => {
      if (open) activate()
      else deactivate(true)
    },
    { immediate: true }
  )

  onBeforeUnmount(() => {
    deactivate(false)
  })
}
