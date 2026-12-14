import tailwindcss from '@tailwindcss/vite'

const isProd = process.env.NODE_ENV === 'production'

// https://nuxt.com/docs/api/configuration/nuxt-config
export default defineNuxtConfig({
  compatibilityDate: '2025-07-15',
  devtools: { enabled: !isProd },
  srcDir: 'app/',

  app: {
    head: {
      htmlAttrs: {
        lang: 'en',
      },
      title: 'Turnly',
      titleTemplate: '%s · Turnly',
      meta: [
        { name: 'viewport', content: 'width=device-width, initial-scale=1' },
        {
          name: 'description',
          content: 'Turnly keeps students, instructors, and administrators in sync across coursework submissions, rubric grading, and academic analytics.',
        },
      ],
      script: [
        {
          key: 'turnly-theme-boot',
          innerHTML: "try{var t=localStorage.getItem('turnly:theme');if(t==='dark'||t==='system'){document.documentElement.dataset.theme='dark';document.documentElement.dataset.themePref=t;}else if(t==='light'){document.documentElement.dataset.theme='light';document.documentElement.dataset.themePref='light';}}catch(e){}",
        },
      ],
    },
  },

  modules: [
    '@nuxt/icon',
    '@pinia/nuxt',
  ],

  css: [
    '~/assets/css/tokens.css',         // Design system custom properties & WCAG focus rules
    '~/assets/css/tailwind.css',       // Tailwind CSS v4 utilities & theme tokens
    '~/assets/css/sidebar-layout.css', // Shell layout & sidebar variables
    '~/assets/css/main.css',           // Resets & base typography
    '~/assets/css/animations.css',     // System-wide animations & transitions
    '~/assets/css/dark-theme.css',     // Global dark mode overrides
  ],

  vite: {
    plugins: [tailwindcss()],
    optimizeDeps: {
      include: [
        ...(!isProd ? ['@vue/devtools-core'] : []),
        'lucide-vue-next',
        'zod',
      ],
    },
  },

  nitro: {
    preset: 'node-server',
    compressPublicAssets: true,
  },

  runtimeConfig: {
    apiProxyTarget: '',
    public: {
      apiBase: '/api',
    },
  },

  routeRules: {
    '/**': {
      headers: {
        'X-Content-Type-Options': 'nosniff',
        'X-Frame-Options': 'SAMEORIGIN',
        'Referrer-Policy': 'strict-origin-when-cross-origin',
      },
    },
    '/_nuxt/**': {
      headers: {
        'Cache-Control': 'public, max-age=31536000, immutable',
      },
    },
    '/student/**': { ssr: false },
    '/instructor/**': { ssr: false },
    '/admin/**': { ssr: false },
    '/healthz': {
      headers: {
        'Cache-Control': 'no-store, no-cache, must-revalidate',
      },
    },
    '/api/**': {
      headers: {
        'Cache-Control': 'no-store, no-cache, must-revalidate',
      },
    },
  },
})
