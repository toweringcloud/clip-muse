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
