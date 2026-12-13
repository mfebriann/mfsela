import { defineConfig } from 'vite'
import { localApi } from './server/local.mjs'

export default defineConfig({
  build: { assetsInlineLimit: 0 },
  plugins: [{
    name:'mfsela-local-api',
    configureServer(server) { server.middlewares.use(localApi()) },
    configurePreviewServer(server) { server.middlewares.use(localApi()) },
  }],
})
