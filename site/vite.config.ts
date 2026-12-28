import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

/**
 * Link previews (Discord, iMessage, …) need an absolute image URL. Vercel provides the
 * production domain at build time; set SITE_URL when hosting elsewhere.
 */
const domain = process.env.VERCEL_PROJECT_PRODUCTION_URL
const siteUrl = process.env.SITE_URL ?? (domain ? `https://${domain}` : '')

export default defineConfig({
  plugins: [
    react(),
    { name: 'site-url', transformIndexHtml: (html) => html.replaceAll('%SITE_URL%', siteUrl) },
  ],
})
