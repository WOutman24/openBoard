// @ts-check
import { defineConfig } from 'astro/config';

import react from '@astrojs/react';

// https://astro.build/config
export default defineConfig({
  // hides Astro's little toolbar at the bottom of the page in dev mode
  devToolbar: { enabled: false },

  redirects: {
    '/': '/login',
  },

  integrations: [react()],
});