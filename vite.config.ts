import path from 'node:path';
import { cloudflare } from '@cloudflare/vite-plugin';
import { flue, flueWorkerConfig } from '@flue/vite';
import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

// Flue + React + Tailwind v4 + Cloudflare Workers Vite setup
// NOTE: `flue()` MUST come before `cloudflare()`.
export default defineConfig({
	plugins: [
		flue(),
		react(),
		tailwindcss(),
		cloudflare({ config: flueWorkerConfig() }),
	],
	// Pre-bundle all Worker-side Flue/Cloudflare dependencies upfront in one pass.
	// Without this, late discovery during `'use agent'` transforms triggers 3-4 mid-flight
	// dep-optimizer reloads in `.vite/deps_clip_muse/`, causing transient missing chunk errors.
	environments: {
		clip_muse: {
			optimizeDeps: {
				include: [
					'@flue/runtime',
					'@flue/runtime/internal',
					'@flue/runtime/routing',
					'@flue/runtime/cloudflare/internal',
					'@flue/runtime/cloudflare/workers-ai',
					'@flue/runtime > @earendil-works/pi-ai/providers/google',
					'agents',
					'hono',
					'valibot',
				],
			},
		},
	},
	resolve: {
		alias: {
			'@': path.resolve(import.meta.dirname, './src'),
		},
		dedupe: ['react', 'react-dom'],
	},
	server: {
		host: true,
		allowedHosts: true,
		cors: true,
	},
});
