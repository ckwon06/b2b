import { existsSync } from 'node:fs'
import react from '@vitejs/plugin-react'
import { defineConfig, type Plugin } from 'vite'

/** Answers /api/… in the dev server with the same functions Vercel runs on the hosted site. */
function serverFunctions(): Plugin {
  return {
    name: 'b2b-server-functions',
    configureServer(server) {
      server.middlewares.use('/api', async (request, response, next) => {
        const name = request.url?.match(/^\/([a-z-]+)(?:\?|$)/)?.[1]
        if (!name || !existsSync(`${server.config.root}/api/${name}.ts`)) return next()
        try {
          const { GET } = await server.ssrLoadModule(`/api/${name}.ts`)
          const answer: Response = await GET(new Request(`http://127.0.0.1/api${request.url}`))
          response.statusCode = answer.status
          answer.headers.forEach((value, header) => response.setHeader(header, value))
          response.end(Buffer.from(await answer.arrayBuffer())) // bytes, so audio arrives intact
        } catch (error) {
          // An error here would otherwise stop the whole dev server.
          server.config.logger.error(`/api/${name} failed: ${String(error)}`)
          response.statusCode = 500
          response.end(`/api/${name} failed; see the dev server's output.`)
        }
      })
    },
  }
}

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), serverFunctions()],
  server: {
    // Spotify sign-in accepts 127.0.0.1 as a local address, but not localhost.
    host: '127.0.0.1',
    port: 5173,
    strictPort: true,
    // The YouTube download server (npm run yt-audio), reached through b2b's own address.
    proxy: {
      '/yt-audio': {
        target: 'http://127.0.0.1:5055',
        rewrite: (path) => path.replace(/^\/yt-audio/, ''),
      },
    },
  },
})
