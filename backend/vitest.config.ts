import { cloudflareTest, readD1Migrations } from "@cloudflare/vitest-plugin";
import { defineConfig } from "vite-plus";

export default defineConfig({
	plugins: [
		cloudflareTest(async () => {
			const migrations = await readD1Migrations(
				new URL("./migrations", import.meta.url).pathname,
			);

			return {
				config: true,
				miniflare: {
					bindings: {
						TEST_MIGRATIONS: migrations,
					},
				},
			};
		}),
	],
	test: {
		setupFiles: ["./test/apply-migrations.ts"],
	},
});
