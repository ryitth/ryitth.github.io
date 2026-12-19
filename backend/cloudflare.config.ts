import { bindings, defineConfig } from "cf/config";
import * as entrypoint from "./src/index.ts" with { type: "cf-worker" };

export default defineConfig({
	worker: {
		name: "backend",
		compatibilityDate: "2026-12-16",
		entrypoint,
		observability: {
			enabled: true,
			logs: { enabled: true },
			traces: { enabled: true, headSamplingRate: 0.05 },
			issues: { enabled: true },
		},
		env: {
			WORLD: bindings.text("World"),
			FIREBASE_PROJECT_ID: bindings.text("not-configured"),
			TELEGRAM_BOT_TOKEN: bindings.secret(),
			ALLOWED_ORIGINS: bindings.text("http://localhost:5173"),
			AUTH_RATE_LIMITER: bindings.rateLimit({
				namespace: "24280077501",
				simple: { limit: 30, period: 60 },
			}),
			DB: bindings.d1({
				id: "deadbeef-0000-4000-8000-000000000001",
				name: "deadheat-local",
				dev: { remote: false },
			}),
		},
	},
});
