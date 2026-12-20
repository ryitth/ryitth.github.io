import { getOrCreatePlayerForVerifiedIdentity } from "../account";
import {
	authenticateAccessToken,
	createSession,
	revokeAllPlayerSessions,
	revokeSession,
	rotateRefreshToken,
	validateWebRefreshCsrf,
} from "./session";
import { verifyFirebaseIdToken } from "./firebase";
import type { FirebaseVerifiedIdentity } from "./firebase";
import { verifyTelegramInitData } from "./telegram";
import type { TelegramVerifiedIdentity } from "./telegram";

const REFRESH_COOKIE = "__Host-dh_refresh";
const CSRF_COOKIE = "__Host-dh_csrf";
const MAX_JSON_BODY_BYTES = 10_240;
const MAX_FIREBASE_TOKEN_LENGTH = 16_384;
const TOKEN_PATTERN = /^[A-Za-z0-9_-]{43}$/;
const JSON_HEADERS = {
	"Cache-Control": "no-store",
	"Content-Type": "application/json; charset=utf-8",
	"X-Content-Type-Options": "nosniff",
};

const AUTH_PATHS = new Set([
	"/api/auth/firebase",
	"/api/auth/telegram",
	"/api/auth/refresh",
	"/api/auth/logout",
	"/api/auth/logout-all",
	"/api/me",
]);

export type AuthRateLimitBinding = {
	limit(input: { key: string }): Promise<{ success: boolean }>;
};

export type AuthHttpEnvironment = {
	DB: D1Database;
	AUTH_RATE_LIMITER: AuthRateLimitBinding;
	FIREBASE_PROJECT_ID?: string;
	TELEGRAM_BOT_TOKEN?: string;
	ALLOWED_ORIGINS?: string;
};

export type AuthHttpOptions = {
	now?: () => number;
	verifyFirebase?: (idToken: string, projectId: string) => Promise<FirebaseVerifiedIdentity>;
	verifyTelegram?: (rawInitData: string, botToken: string) => Promise<TelegramVerifiedIdentity>;
	checkRateLimit?: (request: Request) => Promise<boolean>;
};

type PlayerSummaryRow = {
	player_id: string;
	display_name: string;
	zombie_name: string;
	locale: string;
	cosmetics_json: string;
	settings_json: string;
	profile_revision: number;
	profile_updated_at: number;
	xp: number;
	races: number;
	wins: number;
	parts: number;
	trophies: number;
	wagered_gold: number;
	wagered_crystals: number;
	won_gold: number;
	won_crystals: number;
	progress_revision: number;
	gold_balance: number;
	crystals_balance: number;
	wallet_revision: number;
};

class HttpError extends Error {
	readonly status: number;
	readonly code: string;

	constructor(status: number, code: string) {
		super(code);
		this.status = status;
		this.code = code;
	}
}

function jsonResponse(
	body: unknown,
	status = 200,
	origin: string | null = null,
	cookies: Array<string> = [],
	extraHeaders: Record<string, string> = {},
): Response {
	const headers = new Headers(JSON_HEADERS);
	for (const [name, value] of Object.entries(extraHeaders)) {
		headers.set(name, value);
	}
	if (origin) {
		headers.set("Access-Control-Allow-Origin", origin);
		headers.set("Access-Control-Allow-Credentials", "true");
		headers.append("Vary", "Origin");
	}
	for (const cookie of cookies) {
		headers.append("Set-Cookie", cookie);
	}
	return new Response(JSON.stringify(body), { status, headers });
}

function parseAllowedOrigins(value: string | undefined): Set<string> {
	const origins = new Set<string>();
	for (const candidate of (value ?? "").split(",")) {
		const origin = candidate.trim();
		if (!origin) {
			continue;
		}
		try {
			const parsed = new URL(origin);
			const secure = parsed.protocol === "https:";
			const localHttp =
				parsed.protocol === "http:" &&
				(parsed.hostname === "localhost" || parsed.hostname === "127.0.0.1");
			if (parsed.origin === origin && (secure || localHttp)) {
				origins.add(origin);
			}
		} catch {
			// Invalid configuration entries are ignored.
		}
	}
	return origins;
}

function readCookie(request: Request, name: string): string | null {
	const header = request.headers.get("Cookie");
	if (!header) {
		return null;
	}
	let found: string | null = null;
	for (const item of header.split(";")) {
		const separator = item.indexOf("=");
		if (separator < 0 || item.slice(0, separator).trim() !== name) {
			continue;
		}
		if (found !== null) {
			throw new HttpError(400, "invalid_cookie");
		}
		found = item.slice(separator + 1).trim();
	}
	return found;
}

function getBearerToken(header: string | null, maxLength: number): string {
	if (!header || header.length > maxLength + 16) {
		throw new HttpError(401, "unauthorized");
	}
	const match = /^Bearer ([^\s]+)$/i.exec(header);
	if (!match?.[1] || match[1].length > maxLength) {
		throw new HttpError(401, "unauthorized");
	}
	return match[1];
}

async function readTextBody(request: Request, maxBytes: number): Promise<string> {
	const advertisedLength = request.headers.get("Content-Length");
	if (advertisedLength && /^\d+$/.test(advertisedLength) && Number(advertisedLength) > maxBytes) {
		throw new HttpError(413, "request_too_large");
	}
	if (!request.body) {
		return "";
	}
	const reader = request.body.getReader();
	const chunks: Array<Uint8Array> = [];
	let total = 0;
	try {
		while (true) {
			const result = await reader.read();
			if (result.done) {
				break;
			}
			const chunk: unknown = result.value;
			if (!ArrayBuffer.isView(chunk)) {
				throw new HttpError(400, "invalid_request_body");
			}
			const byteChunk = new Uint8Array(chunk.buffer, chunk.byteOffset, chunk.byteLength);
			total += byteChunk.byteLength;
			if (total > maxBytes) {
				await reader.cancel();
				throw new HttpError(413, "request_too_large");
			}
			chunks.push(byteChunk);
		}
	} finally {
		reader.releaseLock();
	}
	const bytes = new Uint8Array(total);
	let offset = 0;
	for (const chunk of chunks) {
		bytes.set(chunk, offset);
		offset += chunk.byteLength;
	}
	return new TextDecoder().decode(bytes);
}

type JsonValue = string | number | boolean | null | Array<JsonValue> | JsonObject;

type JsonObject = {
	[key: string]: JsonValue;
};

function isJsonValue(value: unknown): value is JsonValue {
	if (value === null || typeof value === "string" || typeof value === "boolean") {
		return true;
	}
	if (typeof value === "number") {
		return Number.isFinite(value);
	}
	if (Array.isArray(value)) {
		return value.every(isJsonValue);
	}
	return isJsonObject(value);
}

function isJsonObject(value: unknown): value is JsonObject {
	return (
		typeof value === "object" &&
		value !== null &&
		!Array.isArray(value) &&
		Object.values(value).every(isJsonValue)
	);
}

async function readJsonBody(request: Request): Promise<JsonObject> {
	const contentType = request.headers.get("Content-Type")?.split(";")[0]?.trim().toLowerCase();
	if (contentType !== "application/json") {
		throw new HttpError(415, "content_type_not_supported");
	}
	const raw = await readTextBody(request, MAX_JSON_BODY_BYTES);
	let value: unknown;
	try {
		value = JSON.parse(raw) as unknown;
	} catch {
		throw new HttpError(400, "invalid_json");
	}
	if (!isJsonObject(value)) {
		throw new HttpError(400, "invalid_request");
	}
	return value;
}

function safeJsonObject(value: string): JsonObject {
	try {
		const parsed: unknown = JSON.parse(value) as unknown;
		return isJsonObject(parsed) ? parsed : {};
	} catch {
		return {};
	}
}

function createWebCookies(
	refreshToken: string,
	csrfToken: string,
	expiresAt: number,
	now: number,
): Array<string> {
	const maxAge = Math.max(0, Math.floor((expiresAt - now) / 1000));
	return [
		REFRESH_COOKIE +
			"=" +
			refreshToken +
			"; Path=/; Max-Age=" +
			maxAge +
			"; HttpOnly; Secure; SameSite=Strict",
		CSRF_COOKIE + "=" + csrfToken + "; Path=/; Max-Age=" + maxAge + "; Secure; SameSite=Strict",
	];
}

function clearWebCookies(): Array<string> {
	return [
		REFRESH_COOKIE + "=; Path=/; Max-Age=0; HttpOnly; Secure; SameSite=Strict",
		CSRF_COOKIE + "=; Path=/; Max-Age=0; Secure; SameSite=Strict",
	];
}

function preflightResponse(request: Request, origin: string | null, path: string): Response {
	if (!origin) {
		return jsonResponse({ status: "error", code: "origin_not_allowed" }, 403);
	}

	const allow = path === "/api/me" ? "GET, OPTIONS" : "POST, OPTIONS";
	const requestedMethod = request.headers.get("Access-Control-Request-Method")?.toUpperCase();

	if (!requestedMethod || !isExpectedMethod(path, requestedMethod)) {
		return jsonResponse({ status: "error", code: "method_not_allowed" }, 405, origin, [], {
			Allow: allow,
		});
	}

	const requestedHeaders = (request.headers.get("Access-Control-Request-Headers") ?? "")
		.split(",")
		.map((header) => header.trim().toLowerCase())
		.filter(Boolean);

	const allowedHeaders = new Set(["authorization", "content-type", "x-csrf-token"]);

	if (requestedHeaders.some((header) => !allowedHeaders.has(header))) {
		return jsonResponse({ status: "error", code: "headers_not_allowed" }, 403, origin);
	}

	const headers = new Headers({
		"Access-Control-Allow-Origin": origin,
		"Access-Control-Allow-Credentials": "true",
		"Access-Control-Allow-Methods": allow,
		"Access-Control-Allow-Headers": "Authorization, Content-Type, X-CSRF-Token",
		"Access-Control-Max-Age": "600",
		"Cache-Control": "no-store",
		Vary: "Origin, Access-Control-Request-Headers, Access-Control-Request-Method",
	});

	return new Response(null, { status: 204, headers });
}

function isExpectedMethod(path: string, method: string): boolean {
	if (path === "/api/me") {
		return method === "GET";
	}
	return method === "POST";
}

function methodNotAllowed(origin: string | null, path: string): Response {
	const allow = path === "/api/me" ? "GET, OPTIONS" : "POST, OPTIONS";
	return jsonResponse({ status: "error", code: "method_not_allowed" }, 405, origin, [], {
		Allow: allow,
	});
}

export function createAuthHttpHandler(
	environment: AuthHttpEnvironment,
	options: AuthHttpOptions = {},
): (request: Request) => Promise<Response | null> {
	const allowedOrigins = parseAllowedOrigins(environment.ALLOWED_ORIGINS);
	const verifyFirebase = options.verifyFirebase ?? verifyFirebaseIdToken;
	const verifyTelegram = options.verifyTelegram ?? verifyTelegramInitData;
	const now = options.now ?? Date.now;
	const checkRateLimit =
		options.checkRateLimit ??
		(async (request: Request): Promise<boolean> => {
			const clientIp = request.headers.get("CF-Connecting-IP");
			if (!clientIp || clientIp.length > 64) {
				throw new HttpError(503, "rate_limit_unavailable");
			}
			const result = await environment.AUTH_RATE_LIMITER.limit({
				key: "auth:" + clientIp,
			});
			return result.success;
		});

	return async (request: Request): Promise<Response | null> => {
		const url = new URL(request.url);
		const path = url.pathname;
		if (!AUTH_PATHS.has(path)) {
			return null;
		}

		const originHeader = request.headers.get("Origin");
		if (originHeader && !allowedOrigins.has(originHeader)) {
			return jsonResponse({ status: "error", code: "origin_not_allowed" }, 403);
		}
		const origin = originHeader && allowedOrigins.has(originHeader) ? originHeader : null;

		if (request.method === "OPTIONS") {
			return preflightResponse(request, origin, path);
		}
		if (!isExpectedMethod(path, request.method)) {
			return methodNotAllowed(origin, path);
		}

		try {
			if (!(await checkRateLimit(request))) {
				return jsonResponse({ status: "error", code: "rate_limited" }, 429, origin, [], {
					"Retry-After": "60",
				});
			}

			if (path === "/api/auth/firebase") {
				if (!origin) {
					throw new HttpError(403, "origin_not_allowed");
				}
				const projectId = environment.FIREBASE_PROJECT_ID?.trim();
				if (!projectId || projectId === "not-configured") {
					throw new HttpError(503, "auth_provider_not_configured");
				}
				const idToken = getBearerToken(
					request.headers.get("Authorization"),
					MAX_FIREBASE_TOKEN_LENGTH,
				);
				let identity: FirebaseVerifiedIdentity;
				try {
					identity = await verifyFirebase(idToken, projectId);
				} catch {
					throw new HttpError(401, "invalid_credentials");
				}
				const account = await getOrCreatePlayerForVerifiedIdentity(environment.DB, identity);
				const session = await createSession(
					environment.DB,
					account.playerId,
					identity.provider,
					"web",
					{ now },
				);
				if (!session.csrfToken) {
					throw new HttpError(503, "session_creation_failed");
				}
				return jsonResponse(
					{
						status: "ok",
						playerId: account.playerId,
						created: account.created,
						accessToken: session.accessToken,
						tokenType: "Bearer",
						accessExpiresAt: session.accessExpiresAt,
					},
					200,
					origin,
					createWebCookies(
						session.refreshToken,
						session.csrfToken ?? "",
						session.refreshExpiresAt,
						now(),
					),
				);
			}

			if (path === "/api/auth/telegram") {
				const botToken = environment.TELEGRAM_BOT_TOKEN;
				if (!botToken) {
					throw new HttpError(503, "auth_provider_not_configured");
				}
				const body = await readJsonBody(request);
				if (
					typeof body.initData !== "string" ||
					body.initData.length === 0 ||
					body.initData.length > 8192
				) {
					throw new HttpError(400, "invalid_request");
				}
				let identity: TelegramVerifiedIdentity;
				try {
					identity = await verifyTelegram(body.initData, botToken);
				} catch {
					throw new HttpError(401, "invalid_credentials");
				}
				const account = await getOrCreatePlayerForVerifiedIdentity(environment.DB, identity);
				const session = await createSession(
					environment.DB,
					account.playerId,
					identity.provider,
					"telegram",
					{ now },
				);
				return jsonResponse(
					{
						status: "ok",
						playerId: account.playerId,
						created: account.created,
						accessToken: session.accessToken,
						refreshToken: session.refreshToken,
						tokenType: "Bearer",
						accessExpiresAt: session.accessExpiresAt,
						refreshExpiresAt: session.refreshExpiresAt,
					},
					200,
					origin,
				);
			}

			if (path === "/api/auth/refresh") {
				const refreshCookie = readCookie(request, REFRESH_COOKIE);
				const csrfCookie = readCookie(request, CSRF_COOKIE);
				if (refreshCookie !== null) {
					if (!origin) {
						throw new HttpError(403, "origin_not_allowed");
					}
					const csrfHeader = request.headers.get("X-CSRF-Token");
					if (!csrfCookie || !csrfHeader || csrfCookie !== csrfHeader) {
						throw new HttpError(403, "csrf_invalid");
					}
					const csrfValid = await validateWebRefreshCsrf(
						environment.DB,
						refreshCookie,
						csrfCookie,
						{ now },
					);
					if (!csrfValid) {
						throw new HttpError(403, "csrf_invalid");
					}
					const session = await rotateRefreshToken(environment.DB, refreshCookie, {
						now,
						expectedClientType: "web",
					});
					if (!session.csrfToken) {
						throw new HttpError(503, "session_rotation_failed");
					}
					return jsonResponse(
						{
							status: "ok",
							accessToken: session.accessToken,
							tokenType: "Bearer",
							accessExpiresAt: session.accessExpiresAt,
						},
						200,
						origin,
						createWebCookies(
							session.refreshToken,
							session.csrfToken ?? "",
							session.refreshExpiresAt,
							now(),
						),
					);
				}
				if (csrfCookie !== null) {
					throw new HttpError(401, "invalid_session");
				}
				const body = await readJsonBody(request);
				if (typeof body.refreshToken !== "string" || !TOKEN_PATTERN.test(body.refreshToken)) {
					throw new HttpError(401, "invalid_session");
				}
				const session = await rotateRefreshToken(environment.DB, body.refreshToken, {
					now,
					expectedClientType: "telegram",
				});
				return jsonResponse(
					{
						status: "ok",
						accessToken: session.accessToken,
						refreshToken: session.refreshToken,
						tokenType: "Bearer",
						accessExpiresAt: session.accessExpiresAt,
						refreshExpiresAt: session.refreshExpiresAt,
					},
					200,
					origin,
				);
			}

			if (path === "/api/auth/logout" || path === "/api/auth/logout-all") {
				const accessToken = getBearerToken(request.headers.get("Authorization"), 128);
				const authenticated = await authenticateAccessToken(environment.DB, accessToken, { now });
				let revokedSessions: number | undefined;
				if (path === "/api/auth/logout") {
					await revokeSession(environment.DB, authenticated.sessionId, now());
				} else {
					revokedSessions = await revokeAllPlayerSessions(
						environment.DB,
						authenticated.playerId,
						now(),
					);
				}
				const responseBody = {
					status: "ok",
					revokedSessions,
				};
				return jsonResponse(
					responseBody,
					200,
					origin,
					authenticated.clientType === "web" ? clearWebCookies() : [],
				);
			}

			if (path === "/api/me") {
				const accessToken = getBearerToken(request.headers.get("Authorization"), 128);
				const authenticated = await authenticateAccessToken(environment.DB, accessToken, { now });
				const row = await environment.DB.prepare(
					"SELECT p.player_id, pr.display_name, pr.zombie_name, pr.locale, pr.cosmetics_json, pr.settings_json, pr.revision AS profile_revision, pr.updated_at AS profile_updated_at, pg.xp, pg.races, pg.wins, pg.parts, pg.trophies, pg.wagered_gold, pg.wagered_crystals, pg.won_gold, pg.won_crystals, pg.revision AS progress_revision, w.gold_balance, w.crystals_balance, w.revision AS wallet_revision FROM players p JOIN player_profiles pr ON pr.player_id = p.player_id JOIN player_progress pg ON pg.player_id = p.player_id JOIN wallets w ON w.player_id = p.player_id WHERE p.player_id = ? AND p.status = 'active' LIMIT 1",
				)
					.bind(authenticated.playerId)
					.first<PlayerSummaryRow>();
				if (!row) {
					throw new HttpError(404, "player_not_found");
				}
				return jsonResponse(
					{
						status: "ok",
						player: {
							playerId: row.player_id,
							profile: {
								displayName: row.display_name,
								zombieName: row.zombie_name,
								locale: row.locale,
								cosmetics: safeJsonObject(row.cosmetics_json),
								settings: safeJsonObject(row.settings_json),
								revision: row.profile_revision,
								updatedAt: row.profile_updated_at,
							},
							progress: {
								xp: row.xp,
								races: row.races,
								wins: row.wins,
								parts: row.parts,
								trophies: row.trophies,
								wageredGold: row.wagered_gold,
								wageredCrystals: row.wagered_crystals,
								wonGold: row.won_gold,
								wonCrystals: row.won_crystals,
								revision: row.progress_revision,
							},
							wallet: {
								gold: row.gold_balance,
								crystals: row.crystals_balance,
								revision: row.wallet_revision,
							},
						},
					},
					200,
					origin,
				);
			}
			return null;
		} catch (error) {
			if (error instanceof HttpError) {
				return jsonResponse({ status: "error", code: error.code }, error.status, origin);
			}
			if (error instanceof Error && error.message === "invalid_session") {
				return jsonResponse({ status: "error", code: "invalid_session" }, 401, origin);
			}
			return jsonResponse({ status: "error", code: "service_unavailable" }, 503, origin);
		}
	};
}

export async function handleAuthRequest(
	request: Request,
	environment: AuthHttpEnvironment,
): Promise<Response | null> {
	return createAuthHttpHandler(environment)(request);
}
