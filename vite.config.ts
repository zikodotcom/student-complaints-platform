import { defineConfig, loadEnv } from 'vite'
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, '.', '')
  const target = env.API_PROXY_TARGET || 'http://127.0.0.1:8080'
  const proxy = { '/api': { target, changeOrigin: true }, '/health': { target, changeOrigin: true } }
  return { server: { proxy }, preview: { proxy } }
})
