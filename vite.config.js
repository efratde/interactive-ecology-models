import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// base must match the GitHub Pages repo path: https://efratde.github.io/interactive-ecology-models/
export default defineConfig({
  base: '/interactive-ecology-models/',
  plugins: [react()],
})
