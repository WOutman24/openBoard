// @ts-check
import { defineConfig } from 'astro/config';

// https://astro.build/config
export default defineConfig({
  devToolbar: { enabled: false }, // hides Astro's little toolbar at the bottom of the page in dev mode
  redirects: {
    '/': '/login',
  },
});
