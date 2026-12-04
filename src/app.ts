import { createAgentRouter } from '@flue/runtime/routing';
import { Hono } from 'hono';
import { ClipMuse } from './agents/clip-muse.ts';
import { Hello } from './agents/hello.ts';

const app = new Hono();

// Health & stack metadata endpoint
app.get('/api/health', (c) => {
	return c.json({
		name: 'clip-muse',
		status: 'ok',
		framework: 'Flue v2 + Cloudflare Workers AI + ElevenLabs SFX',
		agents: ['/agents/hello/:conversationId', '/agents/clip-muse/:conversationId'],
	});
});

// Mount both the starter Hello Flue agent and the main ClipMuse director agent
app.route('/agents/hello', createAgentRouter(Hello));
app.route('/agents/clip-muse', createAgentRouter(ClipMuse));

export default app;
