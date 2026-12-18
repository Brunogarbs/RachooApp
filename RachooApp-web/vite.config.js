import { defineConfig, loadEnv } from 'vite'
import react from '@vitejs/plugin-react'

// https://vite.dev/config/
export default defineConfig(({ command, mode }) => {
  const env = loadEnv(mode, process.cwd(), '')
  // Endereço da API, embutido no build. VITE_API_URL ainda vale (nome antigo).
  const apiUrl = (env.API_URL || env.VITE_API_URL || '').replace(/\/+$/, '')

  if (command === 'build' && !apiUrl) {
    const producao = env.VERCEL_ENV === 'production' || (env.NETLIFY && env.CONTEXT === 'production')
    const mensagem = 'Defina API_URL (ex.: https://rachoo-api.onrender.com) nas variáveis de ambiente do projeto e refaça o deploy.'
    // Em produção, sem a API o site não funciona: melhor falhar o deploy.
    // Previews só avisam (e usam localhost:3333).
    if (producao) throw new Error(mensagem)
    if (env.VERCEL || env.NETLIFY) console.warn(`⚠️  ${mensagem}`)
  }

  return {
    plugins: [react()],
    define: {
      __API_URL__: JSON.stringify(apiUrl || 'http://localhost:3333'),
      // Client ID do login com Google (público). Vazio: o botão não aparece.
      __GOOGLE_CLIENT_ID__: JSON.stringify((env.GOOGLE_CLIENT_ID || env.VITE_GOOGLE_CLIENT_ID || '').trim()),
      // Email de contato nas páginas de Termos e Privacidade (LGPD)
      __CONTATO_EMAIL__: JSON.stringify((env.CONTATO_EMAIL || '').trim()),
      // Relatório de erros do site (Sentry). Vazio: desligado.
      __SENTRY_DSN__: JSON.stringify((env.SENTRY_DSN_WEB || '').trim()),
    },
  }
})
