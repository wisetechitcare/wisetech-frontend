import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { visualizer } from 'rollup-plugin-visualizer'
import path from 'path'
import { kitExemption } from './scripts/postcss-kit-exemption.ts'

// Vite 8 loads this file as native ESM, where `__dirname` does not exist.
const root = import.meta.dirname

function muiIconDeepImportPlugin() {
  return {
    name: 'mui-icon-deep-import-interop',
    enforce: 'pre' as const,
    // MUI's deep icon files are CommonJS; route them through the package's ESM barrel
    // so React receives the icon component instead of an optimized module namespace.
    resolveId(source: string) {
      const iconName = /^@mui\/icons-material\/([A-Za-z0-9_]+)$/.exec(source)?.[1]
      return iconName ? `\0mui-icon:${iconName}` : null
    },
    load(id: string) {
      const iconName = /^\0mui-icon:([A-Za-z0-9_]+)$/.exec(id)?.[1]
      return iconName ? `export { ${iconName} as default } from '@mui/icons-material'` : null
    },
  }
}

// https://vitejs.dev/config/
export default defineConfig({
  plugins: [
    react(),
    muiIconDeepImportPlugin(),
    tailwindcss(),
    // Opt-in bundle analysis: `ANALYZE=1 pnpm run build` writes dist/stats.json.
    // Off by default so normal builds are unaffected.
    ...(process.env.ANALYZE
      ? [visualizer({ filename: 'dist/stats.json', template: 'raw-data', gzipSize: true })]
      : []),
  ],
  server: {
    host: '0.0.0.0',
    port: 5173,
    proxy: {
      // The Purchase service. Listed before '/api', which would otherwise take it.
      '/api/v1/purchase': {
        target: 'http://127.0.0.1:9200',
        changeOrigin: true,
        ws: true,
      },
      '/api': {
        target: 'http://localhost:9000',
        changeOrigin: true,
      },
      '/socket.io': {
        target: 'http://localhost:9000',
        changeOrigin: true,
        ws: true,
      },
      '/uploads': {
        target: 'http://localhost:9000',
        changeOrigin: true,
      },
    },
  },
  define: {
    // Make Node globals available in browser — required by @react-pdf/renderer
    global: 'globalThis',
  },
  resolve: {
    // Prevent duplicate Emotion copies (Vite + MUI) which surface as
    // "styled_default is not a function" after a bad HMR / dep re-optimize.
    dedupe: ['react', 'react-dom', '@emotion/react', '@emotion/styled', '@mui/material'],
    alias: {
      '@': path.resolve(root, './src'),
      '@redux': path.resolve(root, './src/redux'),
      '@services': path.resolve(root, './src/services'),
      '@utils': path.resolve(root, './src/utils'),
      '@app': path.resolve(root, './src/app'),
      '@metronic': path.resolve(root, './src/_metronic'),
      '@constants': path.resolve(root, './src/constants'),
      '@components': path.resolve(root, './src/components'),
      '@hooks': path.resolve(root, './src/hooks'),
      '@models': path.resolve(root, './src/models'),
      '@pages': path.resolve(root, './src/app/pages'),
      '@modules': path.resolve(root, './src/modules'),
      'app': path.resolve(root, './src/app'),
      // Polyfill Node's Buffer for browser bundles (@react-pdf/renderer needs it)
      'buffer': path.resolve(root, './node_modules/buffer/index.js'),
    },
  },
  optimizeDeps: {
    include: [
      '@emotion/react',
      '@emotion/styled',
      '@mui/material',
      // Force styles/Popper into the same prebundle crawl so init_styled()
      // runs before Popper evaluates styled_default (Vite+MUI known failure mode).
      '@mui/material/styles',
      '@mui/material/Popper',
      '@mui/icons-material',
      // Lazily `await import()`ed packages MUST be pre-bundled: if Vite only
      // discovers them mid-session it re-optimizes the dep cache, the version
      // hash changes, and the browser's in-flight URL 404s with
      // "Failed to fetch dynamically imported module" (exceljs bug).
      'exceljs',
      'js-confetti',
    ],
  },
  css: {
    // Bootstrap/Metronic utilities skip v2 kit elements (see the plugin file).
    postcss: { plugins: [kitExemption(path.resolve(root, './src/ds'))] },
    preprocessorOptions: {
      scss: {
        quietDeps: true,
        silenceDeprecations: ['import'],
      },
    },
  },
  base: "/",
  build: {
    chunkSizeWarningLimit: 1500,
    rollupOptions: {
      output: {
        // One file with whatever the app statically needs to start. Everything else is left to Rolldown, which already
        // gives each lazy route its own chunks.
        // Do not name vendor chunks by package here: a named chunk also takes in its packages' shared helpers, so the
        // entry ended up importing all of react-pdf, echarts and apexcharts (1.1MB gzipped) for a few tiny functions.
        // Do not split it with maxSize: the pieces import each other in a circle and the app crashes at startup
        // ("i is not a function"), which only shows in a real production build. strictExecutionOrder avoids that but
        // reorders the stylesheets.
        codeSplitting: {
          groups: [{ name: 'startup', tags: ['$initial'] }],
        },
      },
    },
  },
})
