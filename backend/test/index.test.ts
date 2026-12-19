import { exports } from "cloudflare:workers";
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
