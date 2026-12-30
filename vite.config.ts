import { defineConfig } from 'vite'
import { content } from './src/content'
import { renderPortfolio } from './src/portfolio'

export default defineConfig({
  plugins: [{
    name: 'quick-portfolio',
    transformIndexHtml(html, context) {
      return context.path === '/sea/index.html' ? renderPortfolio(html, content) : html
    },
  }],
  server: {
    watch: { ignored: ['**/evidence/**', '**/models/**', '**/archipelago-kit/**'] },
    fs: {
      // Vite replaces its default deny list when this option is set.
      deny: [
        '.env', '.env.*', '*.{crt,pem}', '**/.git/**',
        '**/docs/**', '**/tests/**', '**/evidence/**', '**/models/**', '**/archipelago-kit/**', '*.md',
      ],
    },
  },
  build: {
    rollupOptions: {
      input: ['index.html', 'sea/index.html'],
    },
  },
})
