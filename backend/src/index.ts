import { env } from "cloudflare:workers";

type DatabaseHealthRow = {
	ok: number;
};

const JSON_HEADERS = {
	"Cache-Control": "no-store",
	"Content-Type": "application/json; charset=utf-8",
	"X-Content-Type-Options": "nosniff",
};

function jsonResponse(body: unknown, status = 200): Response {
	return new Response(JSON.stringify(body), {
		status,
		headers: JSON_HEADERS,
	});
}

function methodNotAllowed(): Response {
	return jsonResponse(
		{
			status: "error",
			code: "method_not_allowed",
		},
		405,
	);
}

export default {
	async fetch(request: Request): Promise<Response> {
		const url = new URL(request.url);

		if (url.pathname === "/" || url.pathname === "/api/health") {
			if (request.method !== "GET") {
				return methodNotAllowed();
			}
		}

		if (url.pathname === "/") {
			return jsonResponse({
				service: "dead-heat-api",
				status: "ok",
				health: "/api/health",
			});
		}

		if (url.pathname === "/api/health") {
			try {
				const row = await env.DB.prepare("SELECT 1 AS ok").first<DatabaseHealthRow>();

				if (row?.ok !== 1) {
					throw new Error("D1 health query returned an unexpected result");
				}

				return jsonResponse({
					status: "ok",
					database: "ok",
				});
			} catch {
				return jsonResponse(
					{
						status: "error",
						code: "database_unavailable",
					},
					503,
				);
			}
		}

		return jsonResponse(
			{
				status: "error",
				code: "not_found",
			},
			404,
		);
	},
} satisfies ExportedHandler;
