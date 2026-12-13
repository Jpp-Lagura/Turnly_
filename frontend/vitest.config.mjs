import { realpathSync } from 'node:fs'
import { resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { defineConfig } from 'vitest/config'
import vue from '@vitejs/plugin-vue'

const rawRootDir = fileURLToPath(new URL('./', import.meta.url))
const rootDir = `${realpathSync.native(rawRootDir).replace(/\\/g, '/')}/`
const appDir = `${realpathSync.native(resolve(rawRootDir, 'app')).replace(/\\/g, '/')}/`
const setupFile = `${realpathSync.native(resolve(rawRootDir, 'tests/setup/nuxt-globals.js')).replace(/\\/g, '/')}`

const PROJECT_AUTO_IMPORTS = [
  { name: 'useAuthStore', from: '~/stores/auth', fileSuffix: '/app/stores/auth.js' },
  { name: 'useCoursesStore', from: '~/stores/students-courses', fileSuffix: '/app/stores/students-courses.js' },
  { name: 'useFocusTrap', from: '~/composables/useFocusTrap', fileSuffix: '/app/composables/useFocusTrap.js' },
  { name: 'useEscapeKey', from: '~/composables/useEscapeKey', fileSuffix: '/app/composables/useEscapeKey.js' },
  { name: 'useToast', from: '~/composables/useToast', fileSuffix: '/app/composables/useToast.js' },
  {
    name: 'useStudentSubmissionFlow',
    from: '~/composables/useStudentSubmissionFlow',
    fileSuffix: '/app/composables/useStudentSubmissionFlow.js',
  },
]

/**
 * Nuxt replaces `import.meta.client` / `import.meta.server` at build time.
 * Vitest runs the source files directly, so we mirror that behaviour for the
 * browser (client) build that these components and stores target.
 */
function nuxtImportMetaFlags() {
  return {
    name: 'turnly:test-import-meta-flags',
    enforce: 'pre',
    transform(code, id) {
      if (id.includes('node_modules')) return null
      if (!code.includes('import.meta.client') && !code.includes('import.meta.server')) return null
      return {
        code: code
          .replace(/\bimport\.meta\.client\b/g, 'true')
          .replace(/\bimport\.meta\.server\b/g, 'false'),
        map: null,
      }
    },
  }
}

/**
 * Resolves Nuxt project auto-imports as real ESM imports after Vue SFC compilation
 * so `vi.mock(...)` works normally without pre-loading app modules in `setupFiles`.
 */
function nuxtProjectAutoImports() {
  return {
    name: 'turnly:test-project-auto-imports',
    transform(code, id) {
      const cleanId = id.split('?')[0].replace(/\\/g, '/')
      if (cleanId.includes('node_modules') || !cleanId.includes('/app/')) return null
      if (id.includes('?vue&type=style') || id.includes('?vue&type=template')) return null

      const injected = []
      for (const entry of PROJECT_AUTO_IMPORTS) {
        if (cleanId.endsWith(entry.fileSuffix)) continue
        if (!new RegExp(`\\b${entry.name}\\b`).test(code)) continue
        const alreadyDeclaredOrImported =
          new RegExp(`\\bimport\\s+[^;\\n]*?\\b${entry.name}\\b[^;\\n]*?\\bfrom\\s+['"]`).test(code) ||
          new RegExp(`\\b(?:function|const|let|var)\\s+${entry.name}\\b`).test(code)
        if (!alreadyDeclaredOrImported) {
          injected.push(`import { ${entry.name} } from '${entry.from}';`)
        }
      }

      if (!injected.length) return null
      return {
        code: `${injected.join('\n')}\n${code}`,
        map: null,
      }
    },
  }
}

// Standalone Vitest config so the Nuxt build (`nuxt.config.ts`) stays untouched.
export default defineConfig({
  root: rootDir,
  plugins: [nuxtImportMetaFlags(), vue(), nuxtProjectAutoImports()],
  resolve: {
    alias: [
      { find: /^~~\//, replacement: rootDir },
      { find: /^@@\//, replacement: rootDir },
      { find: /^~\//, replacement: appDir },
      { find: /^@\//, replacement: appDir },
    ],
  },
  test: {
    environment: 'jsdom',
    include: ['tests/**/*.test.js'],
    setupFiles: [setupFile],
    clearMocks: true,
    unstubGlobals: false,
    css: false,
  },
})
