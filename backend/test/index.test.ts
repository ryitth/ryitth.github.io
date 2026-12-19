import { env, exports } from "cloudflare:workers";
import { expect, it } from "vite-plus/test";

const worker = exports.default;

it("returns service metadata from the root endpoint", async () => {
	const response = await worker.fetch("https://example.com/");

	expect(response.status).toBe(200);
	expect(response.headers.get("content-type")).toContain("application/json");
	expect(await response.json()).toEqual({
		service: "dead-heat-api",
		status: "ok",
		health: "/api/health",
	});
});

it("checks D1 connectivity and confirms all required schema tables exist", async () => {
	const response = await worker.fetch("https://example.com/api/health");

	expect(response.status).toBe(200);
	expect(await response.json()).toEqual({
		status: "ok",
		database: "ok",
		schema: "ok",
	});
});

it("accepts future identity provider slugs in the D1 schema", async () => {
	const now = Date.now();
	const playerId = "test-provider-extensibility";
	const playerInsertSql = [
		"INSERT INTO players",
		"(player_id, created_at, updated_at)",
		"VALUES (?, ?, ?)",
	].join(" ");

	await env.DB.prepare(playerInsertSql).bind(playerId, now, now).run();

	const identityInsertSql = [
		"INSERT INTO identities",
		"(identity_id, player_id, provider, provider_subject, linked_at)",
		"VALUES (?, ?, ?, ?, ?)",
	].join(" ");

	for (const provider of ["google", "apple", "steam"]) {
		const result = await env.DB.prepare(identityInsertSql)
			.bind("identity-" + provider, playerId, provider, "subject-" + provider, now)
			.run();

		expect(result.success).toBe(true);
	}

	const linkCodeInsertSql = [
		"INSERT INTO identity_link_codes",
		"(token_hash, player_id, target_provider, created_at, expires_at)",
		"VALUES (?, ?, ?, ?, ?)",
	].join(" ");

	const linkCode = await env.DB.prepare(linkCodeInsertSql)
		.bind("hashed-steam-link-code", playerId, "steam", now, now + 60_000)
		.run();

	expect(linkCode.success).toBe(true);
});
it("rejects methods other than GET on the health endpoint", async () => {
	const response = await worker.fetch("https://example.com/api/health", {
		method: "POST",
	});

	expect(response.status).toBe(405);
	expect(await response.json()).toEqual({
		status: "error",
		code: "method_not_allowed",
	});
});

it("returns a JSON 404 response for unknown routes", async () => {
	const response = await worker.fetch("https://example.com/api/unknown");

	expect(response.status).toBe(404);
	expect(await response.json()).toEqual({
		status: "error",
		code: "not_found",
	});
});
