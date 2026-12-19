import { applyD1Migrations } from "cloudflare:test";
import { env } from "cloudflare:workers";

type TestEnvironment = typeof env & {
	TEST_MIGRATIONS: Parameters<typeof applyD1Migrations>[1];
};

const testEnv = env as TestEnvironment;

await applyD1Migrations(testEnv.DB, testEnv.TEST_MIGRATIONS);
