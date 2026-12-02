import { existsSync } from 'node:fs'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vitest/config'

export default defineConfig({
  base: './',
  define: { __HAS_BGM__: JSON.stringify(existsSync(new URL('./public/bgm/main.mp3', import.meta.url))) },
  plugins: [react()],
  preview: { allowedHosts: true },
  test: { environment: 'node' },
})
