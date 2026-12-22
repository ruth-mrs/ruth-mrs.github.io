import { defineConfig } from 'astro/config';
import react from '@astrojs/react';

export default defineConfig({
  site: 'https://ruth-mrs.github.io',
  integrations: [react()],
  i18n: { defaultLocale: 'es', locales: ['es', 'en'] },
  devToolbar: { enabled: false },
});
