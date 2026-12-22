import { createAppViteConfig } from '@keybridge/config/vite'

export default createAppViteConfig({
  base: '/demo/',
  port: 5173,
  proxy: {
    '/api/demo': {
      target: 'http://localhost:8080',
      changeOrigin: true,
    },
  },
})
