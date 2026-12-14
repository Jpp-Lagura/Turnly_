<script setup>
import { z } from 'zod'
import { loginSchema, resolveAuthErrorMessage, signupSchema } from '~/utils/auth-schemas'

const auth = useAuthStore()
const route = useRoute()

const mode = ref(route.query.mode === 'signup' ? 'signup' : 'login')
const role = ref('student')

watch(() => route.query.mode, (nextMode) => {
  mode.value = nextMode === 'signup' ? 'signup' : 'login'
})

const login = reactive({
  email: '',
  password: '',
  remember: false
})

const signup = reactive({
  name: '',
  studentId: '',
  department: '',
  email: '',
  password: '',
  terms: false
})

const errors = ref({})
const serverError = ref('')
const loading = ref(false)
const errorSummaryRef = ref(null)

const isLogin = computed(() => mode.value === 'login')

const title = computed(() =>
  isLogin.value ? 'Welcome back' : 'Create your account'
)

const lead = computed(() => {
  if (isLogin.value) {
    return 'Log in to pick up where you left off.'
  }

  return role.value === 'student'
    ? 'Join your courses and start submitting.'
    : 'Set up your courses and start grading.'
})

const errorSummaryList = computed(() => {
  const fieldMap = isLogin.value
    ? { email: 'l-email', password: 'l-pw' }
    : {
        name: 's-name',
        studentId: 's-id',
        department: 's-dept',
        email: 's-email',
        password: 's-pw',
        terms: 'terms'
      }

  return Object.entries(errors.value)
    .filter(([, msgs]) => Array.isArray(msgs) && msgs.length > 0)
    .map(([key, msgs]) => ({
      key,
      message: msgs[0],
      targetId: fieldMap[key] || ''
    }))
})

function focusField(targetId) {
  if (!targetId) return
  document.getElementById(targetId)?.focus()
}

function resetFeedback() {
  errors.value = {}
  serverError.value = ''
}

function setMode(next) {
  mode.value = next
  resetFeedback()
}

watch(role, resetFeedback)

function onTabKeydown(e) {
  if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return

  setMode(isLogin.value ? 'signup' : 'login')

  nextTick(() => {
    document.getElementById(`tab-${mode.value}`)?.focus()
  })
}

function clear(key) {
  if (errors.value[key]) {
    delete errors.value[key]
  }
  if (serverError.value) {
    serverError.value = ''
  }
}

function validate() {
  const data = isLogin.value
    ? { ...login }
    : { role: role.value, ...signup }

  const result = isLogin.value
    ? loginSchema.safeParse(data)
    : signupSchema.safeParse(data)

  if (result.success) {
    errors.value = {}
    return true
  }

  errors.value = z.flattenError(result.error).fieldErrors
  return false
}

async function submit() {
  resetFeedback()

  if (!validate()) {
    await nextTick()
    if (errorSummaryRef.value) {
      errorSummaryRef.value.focus()
    } else {
      document.querySelector('[aria-invalid="true"]')?.focus()
    }
    return
  }

  loading.value = true

  try {
    const authenticatedUser = isLogin.value
      ? await auth.login({
          email: login.email,
          password: login.password,
          remember: login.remember
        })
      : await auth.signup({
          name: signup.name,
          studentId: signup.studentId,
          department: signup.department,
          email: signup.email,
          password: signup.password,
          terms: signup.terms,
          role: role.value
        })

    await navigateTo(auth.homeFor(authenticatedUser.role))
  } catch (error) {
    serverError.value = resolveAuthErrorMessage(
      error,
      'Something went wrong. Please try again.'
    )
    await nextTick()
    errorSummaryRef.value?.focus()
  } finally {
    loading.value = false
  }
}

onMounted(() => {
  auth.initialize()
})
</script>

<template>
  <main id="main-content" class="auth" tabindex="-1">
    <NuxtLink class="brand" to="/" aria-label="Turnly home">
      <span class="brand-mark" aria-hidden="true">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round">
          <path d="M12 16V4M7 9l5-5 5 5M5 20h14" />
        </svg>
      </span>
      Turnly
    </NuxtLink>

    <section id="card" class="card">
      <!-- LOGIN / SIGNUP TABS -->
      <div
        id="tabs"
        class="tabs"
        :data-mode="mode"
        role="tablist"
        aria-label="Account"
        @keydown="onTabKeydown"
      >
        <button
          id="tab-login"
          class="tab"
          role="tab"
          type="button"
          aria-controls="panel"
          :aria-selected="mode === 'login'"
          :tabindex="mode === 'login' ? 0 : -1"
          @click="setMode('login')"
        >
          Log in
        </button>

        <button
          id="tab-signup"
          class="tab"
          role="tab"
          type="button"
          aria-controls="panel"
          :aria-selected="mode === 'signup'"
          :tabindex="mode === 'signup' ? 0 : -1"
          @click="setMode('signup')"
        >
          Sign up
        </button>
      </div>

      <header class="head">
        <h1 id="title">{{ title }}</h1>
        <p id="lead">{{ lead }}</p>
      </header>

      <Transition name="turnly-fade">
        <AuthRoleSelector v-if="!isLogin" v-model="role" />
      </Transition>

      <div id="panel" role="tabpanel" :aria-labelledby="`tab-${mode}`">
        <Transition name="turnly-fade">
          <div
            v-if="serverError || errorSummaryList.length"
            ref="errorSummaryRef"
            class="form-error-summary"
            role="alert"
            tabindex="-1"
          >
            <p v-if="serverError" class="form-error-title">{{ serverError }}</p>
            <template v-else>
              <p class="form-error-title">
                Please fix {{ errorSummaryList.length === 1 ? '1 issue' : `${errorSummaryList.length} issues` }} below:
              </p>
              <ul class="form-error-list">
                <li v-for="item in errorSummaryList" :key="item.key">
                  <a
                    v-if="item.targetId"
                    :href="`#${item.targetId}`"
                    @click.prevent="focusField(item.targetId)"
                  >
                    {{ item.message }}
                  </a>
                  <span v-else>{{ item.message }}</span>
                </li>
              </ul>
            </template>
          </div>
        </Transition>

        <Transition name="turnly-fade" mode="out-in">
          <AuthLoginForm
            v-if="isLogin"
            :form="login"
            :errors="errors"
            :loading="loading"
            @submit="submit"
            @clear="clear"
            @switch-mode="setMode"
          />

          <AuthSignupForm
            v-else
            :role="role"
            :form="signup"
            :errors="errors"
            :loading="loading"
            @submit="submit"
            @clear="clear"
            @switch-mode="setMode"
          />
        </Transition>
      </div>
    </section>

    <NuxtLink class="back" to="/">
      ← Back to home
    </NuxtLink>
  </main>
</template>

<style src="~/assets/css/auth.css"></style>

<style scoped>
.form-error-summary {
  margin: 18px 0 4px;
  padding: 12px 14px;
  border-radius: 12px;
  border: 1px solid rgba(185, 28, 28, 0.25);
  background: var(--color-danger-soft, #fef2f2);
  color: var(--color-danger, #b91c1c);
  font-size: 13.5px;
  line-height: 1.45;
}

.form-error-summary:focus-visible {
  outline: 2px solid var(--color-danger, #b91c1c);
  outline-offset: 2px;
}

.form-error-title {
  margin: 0;
  font-weight: 700;
}

.form-error-list {
  margin: 6px 0 0;
  padding-left: 18px;
  display: grid;
  gap: 3px;
}

.form-error-list a {
  color: inherit;
  text-decoration: underline;
  font-weight: 600;
}
</style>
