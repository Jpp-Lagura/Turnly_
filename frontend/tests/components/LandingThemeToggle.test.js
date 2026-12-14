import { nextTick } from 'vue'
import { mount } from '@vue/test-utils'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import LandingPage from '~/pages/index.vue'
import { THEME_STORAGE_KEY, useSettingsStore } from '~/stores/settings'

globalThis.definePageMeta = vi.fn()

describe('Landing page light and dark theme toggle', () => {
  beforeEach(() => {
    delete document.documentElement.dataset.theme
    delete document.documentElement.dataset.themePref
    document.documentElement.classList.remove('theme-transition')
  })

  it('renders the minimalist icon-only theme button in light mode by default and toggles between dark and light', async () => {
    const wrapper = mount(LandingPage)
    await nextTick()

    const root = wrapper.find('.landing')
    const toggle = wrapper.find('[data-testid="landing-theme-toggle"]')

    expect(toggle.exists()).toBe(true)
    expect(toggle.text()).toBe('')
    expect(toggle.find('[data-icon="moon"]').exists()).toBe(true)
    expect(toggle.find('[data-icon="sun"]').exists()).toBe(true)
    expect(toggle.attributes('aria-pressed')).toBe('false')
    expect(toggle.attributes('aria-label')).toBe('Switch to dark theme')
    expect(root.classes()).not.toContain('is-dark')
    expect(root.attributes('data-landing-theme')).toBe('light')

    // Switch to dark theme
    await toggle.trigger('click')
    await nextTick()

    const settings = useSettingsStore()
    expect(settings.saved.appearance.theme).toBe('dark')
    expect(localStorage.getItem(THEME_STORAGE_KEY)).toBe('dark')
    expect(document.documentElement.dataset.theme).toBe('dark')
    expect(document.documentElement.classList.contains('theme-transition')).toBe(true)
    expect(root.classes()).toContain('is-dark')
    expect(root.attributes('data-landing-theme')).toBe('dark')
    expect(toggle.attributes('aria-pressed')).toBe('true')
    expect(toggle.attributes('aria-label')).toBe('Switch to light theme')
    // Unauthenticated visitors should not trigger protected audit/activity network writes
    expect(globalThis.$fetch).not.toHaveBeenCalled()

    // Switch back to light theme
    await toggle.trigger('click')
    await nextTick()

    expect(settings.saved.appearance.theme).toBe('light')
    expect(localStorage.getItem(THEME_STORAGE_KEY)).toBe('light')
    expect(document.documentElement.dataset.theme).toBe('light')
    expect(root.classes()).not.toContain('is-dark')
    expect(root.attributes('data-landing-theme')).toBe('light')
    expect(toggle.attributes('aria-pressed')).toBe('false')

    wrapper.unmount()
  })

  it('restores a previously saved dark theme on mount', async () => {
    localStorage.setItem(THEME_STORAGE_KEY, 'dark')

    const wrapper = mount(LandingPage)
    await nextTick()

    const root = wrapper.find('.landing')
    const toggle = wrapper.find('[data-testid="landing-theme-toggle"]')

    expect(document.documentElement.dataset.theme).toBe('dark')
    expect(root.classes()).toContain('is-dark')
    expect(root.attributes('data-landing-theme')).toBe('dark')
    expect(toggle.attributes('aria-pressed')).toBe('true')

    wrapper.unmount()
  })

  it('allows switching between Light and Dark from the mobile navigation menu', async () => {
    const wrapper = mount(LandingPage)
    await nextTick()

    await wrapper.find('.mobile-menu-btn').trigger('click')
    await nextTick()

    const lightBtn = wrapper.find('[data-testid="landing-mobile-theme-light"]')
    const darkBtn = wrapper.find('[data-testid="landing-mobile-theme-dark"]')
    expect(lightBtn.exists()).toBe(true)
    expect(darkBtn.exists()).toBe(true)
    expect(lightBtn.text()).toBe('')
    expect(darkBtn.text()).toBe('')
    expect(lightBtn.attributes('aria-pressed')).toBe('true')
    expect(darkBtn.attributes('aria-pressed')).toBe('false')

    await darkBtn.trigger('click')
    await nextTick()

    expect(wrapper.find('.landing').classes()).toContain('is-dark')
    expect(document.documentElement.dataset.theme).toBe('dark')
    expect(darkBtn.attributes('aria-pressed')).toBe('true')
    expect(lightBtn.attributes('aria-pressed')).toBe('false')

    await lightBtn.trigger('click')
    await nextTick()

    expect(wrapper.find('.landing').classes()).not.toContain('is-dark')
    expect(document.documentElement.dataset.theme).toBe('light')
    expect(lightBtn.attributes('aria-pressed')).toBe('true')

    wrapper.unmount()
  })
})
