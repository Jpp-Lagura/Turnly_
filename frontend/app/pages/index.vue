<script setup>
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
import {
  Upload, Bell, MessageSquareText, TrendingUp,
  UserPlus, FileUp, Award, Zap, Star, ArrowRight,
  Menu, X, CheckCircle2
} from 'lucide-vue-next'
import {
  LANDING_FEATURES,
  LANDING_STEPS,
  LANDING_STATS,
  LANDING_TESTIMONIALS
} from '~/constants/landing'
import { useSettingsStore } from '~/stores/settings'

definePageMeta({
  layout: 'landing'
})

const ICONS = { Upload, Bell, MessageSquareText, TrendingUp, UserPlus, FileUp, Award }

const settings = useSettingsStore()
const isHydrated = ref(false)
const mobileMenuOpen = ref(false)
const previewStep = ref(0)

const activeTheme = computed(() =>
  settings.saved.appearance?.theme === 'light' ? 'light' : 'dark'
)
const isDark = computed(() => activeTheme.value === 'dark')
const themeToggleLabel = computed(() =>
  isDark.value ? 'Switch to light theme' : 'Switch to dark theme'
)

function setLandingTheme(nextTheme) {
  settings.setTheme(nextTheme)
}

function toggleTheme() {
  setLandingTheme(isDark.value ? 'light' : 'dark')
}

const PREVIEW_STATES = [
  {
    badge: 'Due Oct 13, 2026',
    badgeTone: 'default',
    label: 'Database Design Report preview',
    sub: 'PDF · 2.4 MB · Click to simulate submission flow'
  },
  {
    badge: 'Submitted on time',
    badgeTone: 'submitted',
    label: 'Uploaded · Receipt #SUB-2048',
    sub: 'Timestamped & queued for instructor rubric review'
  },
  {
    badge: 'Graded · 96 / 100',
    badgeTone: 'graded',
    label: 'Rubric feedback published',
    sub: '4 criteria scored · Inline comments ready to view'
  }
]

const currentPreview = computed(() => PREVIEW_STATES[previewStep.value] || PREVIEW_STATES[0])

function cyclePreview() {
  previewStep.value = (previewStep.value + 1) % PREVIEW_STATES.length
}

function closeMobileMenu() {
  mobileMenuOpen.value = false
}

function handleKeydown(event) {
  if (event.key === 'Escape' && mobileMenuOpen.value) {
    mobileMenuOpen.value = false
  }
}

onMounted(() => {
  settings.syncStoredTheme()
  isHydrated.value = true
  window.addEventListener('keydown', handleKeydown)
})

onBeforeUnmount(() => {
  window.removeEventListener('keydown', handleKeydown)
})
</script>

<template>
  <div
    class="landing"
    :class="{ 'is-dark': isHydrated && isDark }"
    :data-landing-theme="isHydrated ? activeTheme : undefined"
  >
    <a href="#landing-main" class="skip-link">Skip to main content</a>

    <!-- NAVBAR -->
    <header class="navbar">
      <a href="#home" class="nav-brand" @click="closeMobileMenu">
        <span class="brand-mark" aria-hidden="true">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
            <path d="M12 16V4M7 9l5-5 5 5M5 20h14" />
          </svg>
        </span>
        Turnly
      </a>

      <nav class="nav-links" aria-label="Main">
        <a href="#home">Home</a>
        <a href="#features">Features</a>
        <a href="#how-it-works">How it Works</a>
        <a href="#contact">Contact</a>
      </nav>

      <div class="nav-actions">
        <button
          type="button"
          class="theme-toggle"
          :class="{ 'is-dark': isHydrated && isDark }"
          :aria-pressed="isHydrated && isDark"
          :aria-label="themeToggleLabel"
          :title="themeToggleLabel"
          data-testid="landing-theme-toggle"
          @click="toggleTheme"
        >
          <svg
            class="theme-toggle-icon icon-moon"
            data-icon="moon"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            stroke-width="1.65"
            stroke-linecap="round"
            stroke-linejoin="round"
            aria-hidden="true"
          >
            <path d="M16.89 4.2A8 8 0 1 0 16.89 19.8A7.97 7.97 0 0 1 16.89 4.2Z" />
          </svg>
          <svg
            class="theme-toggle-icon icon-sun"
            data-icon="sun"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            stroke-width="2.1"
            stroke-linecap="round"
            aria-hidden="true"
          >
            <circle cx="12" cy="12" r="4.2" fill="currentColor" stroke="none" />
            <path d="M12 3.1v2.3M12 18.6v2.3M3.1 12h2.3M18.6 12h2.3M5.71 5.71l1.62 1.62M16.67 16.67l1.62 1.62M18.29 5.71l-1.62 1.62M7.33 16.67l-1.62 1.62" />
          </svg>
        </button>
        <NuxtLink to="/auth" class="btn-text">Login</NuxtLink>
        <NuxtLink to="/auth?mode=signup" class="btn-primary">Sign Up</NuxtLink>
        <button
          type="button"
          class="mobile-menu-btn"
          :aria-expanded="mobileMenuOpen"
          aria-controls="landing-mobile-nav"
          :aria-label="mobileMenuOpen ? 'Close navigation menu' : 'Open navigation menu'"
          @click="mobileMenuOpen = !mobileMenuOpen"
        >
          <X v-if="mobileMenuOpen" :size="20" aria-hidden="true" />
          <Menu v-else :size="20" aria-hidden="true" />
        </button>
      </div>

      <nav
        v-if="mobileMenuOpen"
        id="landing-mobile-nav"
        class="mobile-nav"
        aria-label="Mobile navigation"
      >
        <a href="#home" @click="closeMobileMenu">Home</a>
        <a href="#features" @click="closeMobileMenu">Features</a>
        <a href="#how-it-works" @click="closeMobileMenu">How it Works</a>
        <a href="#contact" @click="closeMobileMenu">Contact</a>
        <div class="mobile-nav-theme" role="group" aria-label="Theme selection">
          <span class="mobile-nav-theme-label">Theme</span>
          <div class="mobile-nav-theme-switch">
            <button
              type="button"
              class="mobile-theme-opt"
              :class="{ 'is-active': !isHydrated || !isDark }"
              :aria-pressed="!isHydrated || !isDark"
              aria-label="Switch to light theme"
              title="Switch to light theme"
              data-testid="landing-mobile-theme-light"
              @click="setLandingTheme('light')"
            >
              <svg
                class="mobile-theme-icon"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                stroke-width="2.1"
                stroke-linecap="round"
                aria-hidden="true"
              >
                <circle cx="12" cy="12" r="4.2" fill="currentColor" stroke="none" />
                <path d="M12 3.1v2.3M12 18.6v2.3M3.1 12h2.3M18.6 12h2.3M5.71 5.71l1.62 1.62M16.67 16.67l1.62 1.62M18.29 5.71l-1.62 1.62M7.33 16.67l-1.62 1.62" />
              </svg>
            </button>
            <button
              type="button"
              class="mobile-theme-opt"
              :class="{ 'is-active': isHydrated && isDark }"
              :aria-pressed="isHydrated && isDark"
              aria-label="Switch to dark theme"
              title="Switch to dark theme"
              data-testid="landing-mobile-theme-dark"
              @click="setLandingTheme('dark')"
            >
              <svg
                class="mobile-theme-icon"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                stroke-width="1.65"
                stroke-linecap="round"
                stroke-linejoin="round"
                aria-hidden="true"
              >
                <path d="M16.89 4.2A8 8 0 1 0 16.89 19.8A7.97 7.97 0 0 1 16.89 4.2Z" />
              </svg>
            </button>
          </div>
        </div>
        <div class="mobile-nav-actions">
          <NuxtLink to="/auth" class="btn-secondary" @click="closeMobileMenu">Log In</NuxtLink>
          <NuxtLink to="/auth?mode=signup" class="btn-primary" @click="closeMobileMenu">Sign Up</NuxtLink>
        </div>
      </nav>
    </header>

    <main id="landing-main" tabindex="-1">
      <!-- HERO + SUBMIT PREVIEW (side by side) -->
      <section id="home" class="hero-wrap">
        <div class="hero-grid">
          <div class="hero">
            <h1>Submit, Track, and Grade Assignments, All in One Place</h1>
            <p>
              From first upload to final grade, Turnly keeps students and
              instructors in sync. Stay organized, meet deadlines, and leave room
              for better learning.
            </p>

            <div class="hero-actions">
              <NuxtLink to="/auth?mode=signup" class="btn-primary">
                <Zap :size="16" aria-hidden="true" />
                Get Started
              </NuxtLink>
              <a href="#features" class="btn-text">Learn More</a>
            </div>

            <div class="trust-row">
              <div class="avatar-stack" aria-hidden="true">
                <span class="mini-avatar">J</span>
                <span class="mini-avatar">A</span>
                <span class="mini-avatar">M</span>
              </div>
              <span>Made for real campus life</span>
            </div>
          </div>

          <div class="submit-preview">
            <div class="submit-card">
              <div class="submit-header">
                <h2>Submit Assignment</h2>
                <span class="submit-badge" :class="`is-${currentPreview.badgeTone}`">
                  {{ currentPreview.badge }}
                </span>
              </div>

              <div class="submit-body">
                <div class="assignment-info">
                  <div class="assignment-icon" aria-hidden="true">
                    <FileUp :size="22" />
                  </div>
                  <div>
                    <div class="assignment-title">Database Design Report</div>
                    <div class="assignment-meta">CS 201 · 2.4 MB · PDF</div>
                  </div>
                </div>

                <div class="upload-zone">
                  <button
                    type="button"
                    class="upload-place"
                    :class="`is-${currentPreview.badgeTone}`"
                    aria-label="Cycle interactive assignment submission preview"
                    @click="cyclePreview"
                  >
                    <CheckCircle2
                      v-if="previewStep > 0"
                      :size="24"
                      class="upload-icon is-success"
                      aria-hidden="true"
                    />
                    <Upload v-else :size="24" class="upload-icon" aria-hidden="true" />
                    <span class="upload-label" aria-live="polite">{{ currentPreview.label }}</span>
                    <span class="upload-sub">{{ currentPreview.sub }}</span>
                  </button>
                </div>

                <div class="submit-actions">
                  <NuxtLink to="/auth?mode=signup" class="btn-primary btn-large">
                    <Award :size="18" aria-hidden="true" />
                    Create Account
                  </NuxtLink>
                  <NuxtLink to="/auth" class="btn-secondary">Log In</NuxtLink>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      <!-- FEATURES -->
      <section id="features" class="features">
        <span class="eyebrow">EVERYTHING YOU NEED</span>
        <h2>Stay focused on what matters</h2>
        <p class="section-sub">A smarter way to manage coursework, from start to finish.</p>

        <div class="feature-grid">
          <div v-for="feature in LANDING_FEATURES" :key="feature.title" class="feature-card">
            <div class="feature-icon" :class="feature.iconClass" aria-hidden="true">
              <component :is="ICONS[feature.icon]" :size="18" />
            </div>
            <h3>{{ feature.title }}</h3>
            <p>{{ feature.description }}</p>
          </div>
        </div>
      </section>

      <!-- HOW IT WORKS -->
      <section id="how-it-works" class="steps">
        <span class="eyebrow">SIMPLIFIED BY DESIGN</span>
        <h2>Three steps. One clear workflow.</h2>
        <p class="section-sub">No complicated setup. Just a better way to work together.</p>

        <div class="steps-grid">
          <div v-for="step in LANDING_STEPS" :key="step.title" class="step-card">
            <div class="step-icon" aria-hidden="true">
              <component :is="ICONS[step.icon]" :size="20" />
            </div>
            <h3>{{ step.title }}</h3>
            <p>{{ step.description }}</p>
          </div>
        </div>
      </section>

      <!-- STATS -->
      <section class="stats" aria-label="Platform highlights">
        <div v-for="stat in LANDING_STATS" :key="stat.label" class="stat">
          <div class="stat-number">{{ stat.number }}</div>
          <div class="stat-label">{{ stat.label }}</div>
        </div>
      </section>

      <!-- TESTIMONIALS -->
      <section class="testimonials">
        <span class="eyebrow">A LITTLE LOVE FROM CAMPUS</span>
        <h2>Better days start with less busywork</h2>
        <p class="section-sub">For the people learning, teaching, and doing the work.</p>

        <div class="testimonial-grid">
          <div v-for="item in LANDING_TESTIMONIALS" :key="item.name" class="testimonial-card">
            <div class="stars" aria-label="5 out of 5 stars">
              <Star v-for="n in 5" :key="n" :size="14" aria-hidden="true" />
            </div>
            <p class="testimonial-text">{{ item.quote }}</p>
            <div class="testimonial-author">
              <span class="avatar-photo" :style="{ background: item.avatarBg }">{{ item.initials }}</span>
              <div>
                <div class="author-name">{{ item.name }}</div>
                <div class="author-role">{{ item.role }}</div>
              </div>
            </div>
          </div>
        </div>
      </section>

      <!-- CTA BANNER -->
      <section class="cta-wrap">
        <div class="cta-banner">
          <div>
            <h2>Ready to simplify your coursework?</h2>
            <p>Your next semester, a little more organized. Start with Turnly.</p>
          </div>
          <NuxtLink to="/auth?mode=signup" class="btn-primary">
            <ArrowRight :size="16" aria-hidden="true" />
            Sign Up
          </NuxtLink>
        </div>
      </section>
    </main>

    <!-- FOOTER -->
    <footer id="contact" class="footer">
      <div class="footer-top">
        <div class="footer-brand">
          <div class="footer-logo">
            <span class="logo-icon-footer" aria-hidden="true">◆</span>
            Turnly
          </div>
          <p>A shared space for learning to move forward. Built for students. Designed for instructors.</p>

          <div class="social-row">
            <a href="mailto:support@turnly.com" aria-label="Email Turnly support"><MessageSquareText :size="15" /></a>
          </div>
        </div>

        <div class="footer-col">
          <h3>Explore</h3>
          <a href="#home">Home</a>
          <a href="#features">Features</a>
          <a href="#how-it-works">How It Works</a>
          <a href="#contact">Contact</a>
        </div>

        <div class="footer-col">
          <h3>Resources</h3>
          <NuxtLink to="/auth">Student and instructor sign in</NuxtLink>
          <NuxtLink to="/auth?mode=signup">Create workspace account</NuxtLink>
          <a href="mailto:support@turnly.com">Contact support</a>
        </div>

        <div class="footer-col">
          <h3>Let's talk</h3>
          <p class="footer-text">hello@turnly.edu</p>
          <p class="footer-text">Monday–Friday<br />9:00 AM–5:00 PM</p>
        </div>
      </div>

      <div class="footer-bottom">
        <span>© 2026 Turnly. All rights reserved.</span>
        <div class="footer-bottom-links">
          <span>Privacy Policy</span>
          <span>·</span>
          <span>Terms of Service</span>
        </div>
      </div>
    </footer>
  </div>
</template>

<style src="~/assets/css/landing.css" scoped></style>
