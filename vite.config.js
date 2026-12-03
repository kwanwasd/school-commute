import { defineConfig, loadEnv } from 'vite'
import timetable from './api/timetable.js'

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), 'NEIS_')
  if (env.NEIS_API_KEY) process.env.NEIS_API_KEY ??= env.NEIS_API_KEY
  const register = server => {
    server.middlewares.use((req, res, next) => {
      if (req.url?.split('?')[0] === '/api/timetable') return timetable(req, res)
      next()
    })
  }
  return { plugins: [{ name: 'school-timetable', configureServer: register, configurePreviewServer: register }] }
})

