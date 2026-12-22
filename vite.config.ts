/// <reference types="vitest/config" />
import { defineConfig } from 'vite'
import pyodideAssets from 'crypto-lab-hidden-bit/vite-pyodide'
import pythonKit from 'crypto-lab-hidden-bit/vite-python-kit'

export default defineConfig({
  build: { target: 'es2022' },
  worker: { format: 'es' as const },
  plugins: [
    pyodideAssets(),
    pythonKit({ directory: 'python', fileName: 'lattice-gentle-python-kit.zip', prefix: 'lattice-gentle-python-kit' }),
  ],
  base: '/crypto-lab-lattice-gentle/',
  test: {
    include: ['src/**/*.test.ts'],
    environment: 'node',
  },
})
