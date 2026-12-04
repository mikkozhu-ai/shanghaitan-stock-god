import { existsSync, readdirSync } from 'node:fs'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vitest/config'

const bgmDir = new URL('./public/bgm/', import.meta.url)
const hasBgm = existsSync(bgmDir) && readdirSync(bgmDir, { withFileTypes: true })
  .some(entry => entry.isFile() && /\.mp3$/i.test(entry.name))

export default defineConfig({
  base: './',
  define: { __HAS_BGM__: JSON.stringify(hasBgm) },
  plugins: [react()],
  preview: { allowedHosts: true },
  test: { environment: 'node' },
})
