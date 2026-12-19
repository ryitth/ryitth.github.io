import { env } from "cloudflare:workers";
import { handleAuthRequest } from "./auth/http";

type DatabaseHealthRow = {
	count: number;
};

const JSON_HEADERS = {
	"Cache-Control": "no-store",
	"Content-Type": "application/json; charset=utf-8",
	"X-Content-Type-Options": "nosniff",
};

const REQUIRED_SCHEMA_TABLES = [
	"players",
	"identities",
	"identity_link_codes",
	"player_profiles",
	"player_progress",
	"wallets",
	"operations",
	"wallet_ledger",
	"item_definitions",
	"inventory_items",
	"player_mutations",
	"achievement_definitions",
	"player_achievement_progress",
	"player_achievements",
	"trophy_definitions",
	"player_trophies",
	"store_catalog",
	"store_offers",
	"payments",
	"payment_events",
	"purchase_grants",
	"matches",
	"match_participants",
	"bets",
	"match_settlements",
	"match_events",
	"chat_messages",
	"audit_events",
	"player_sessions",
];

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
		const authResponse = await handleAuthRequest(request, {
			DB: env.DB,
			AUTH_RATE_LIMITER: env.AUTH_RATE_LIMITER,
			FIREBASE_PROJECT_ID: env.FIREBASE_PROJECT_ID,
			TELEGRAM_BOT_TOKEN: env.TELEGRAM_BOT_TOKEN,
			ALLOWED_ORIGINS: env.ALLOWED_ORIGINS,
		});
		if (authResponse) {
			return authResponse;
		}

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
			let row: DatabaseHealthRow | null;

			try {
				const placeholders = REQUIRED_SCHEMA_TABLES.map(() => "?").join(", ");
				row = await env.DB.prepare(
					`SELECT COUNT(*) AS count
						 FROM sqlite_master
						 WHERE type = 'table'
						 AND name IN (${placeholders})`,
				)
					.bind(...REQUIRED_SCHEMA_TABLES)
					.first<DatabaseHealthRow>();
			} catch {
				return jsonResponse(
					{
						status: "error",
						code: "database_unavailable",
					},
					503,
				);
			}

			if (row?.count !== REQUIRED_SCHEMA_TABLES.length) {
				return jsonResponse(
					{
						status: "error",
						code: "database_schema_unavailable",
					},
					503,
				);
			}

			return jsonResponse({
				status: "ok",
				database: "ok",
				schema: "ok",
			});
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
