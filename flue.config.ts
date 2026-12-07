import { defineConfig } from '@flue/runtime/config';

export default defineConfig({
	target: 'cloudflare',
	// Ship only the providers ClipMuse actually uses (Google Gemini + Cloudflare Workers AI fallback),
	// cutting dev pre-bundling churn and reducing Worker bundle size dramatically.
	providers: ['google', 'cloudflare'],
});
