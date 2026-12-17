/* global process */
import { defineConfig, loadEnv } from 'vite'
import react from '@vitejs/plugin-react'

// https://vite.dev/config/
export default defineConfig(({ command, mode }) => {
  const env = loadEnv(mode, process.cwd(), '')

  // Na Vercel/Netlify o site precisa saber onde está a API: sem isso o
  // bundle cai no localhost:3333 e nada funciona em produção.
  if (command === 'build' && (env.VERCEL || env.NETLIFY) && !env.VITE_API_URL) {
    throw new Error(
      'Defina VITE_API_URL (ex.: https://rachoo-api.onrender.com) nas variáveis de ambiente do projeto e refaça o deploy.'
    )
  }

  return { plugins: [react()] }
})
