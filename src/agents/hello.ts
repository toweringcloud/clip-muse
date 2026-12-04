'use agent';
import { useModel } from '@flue/runtime';

// Default model uses Cloudflare Workers AI (`cloudflare/@cf/...`) — zero API keys needed!
const DEFAULT_MODEL =
	(typeof process !== 'undefined' && process.env?.CLIPMUSE_MODEL) ||
	'cloudflare/@cf/zai-org/glm-4.7-flash';

export function Hello() {
	useModel(DEFAULT_MODEL);

	return `You are the "Hello Flue!" starter agent inside the ClipMuse workspace, running on Cloudflare Workers + Durable Objects + Workers AI.
Greet the user warmly in Korean (or match their language), explain in 2-3 short lines that Flue's durable agent harness + Cloudflare Workers AI is live and connected, and invite them to switch to the "ClipMuse 감독" tab to plan minimalist handmade prop × camera movement stock videos!`;
}
