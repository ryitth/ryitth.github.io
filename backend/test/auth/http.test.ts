import { env } from "cloudflare:workers";
import { expect, it } from "vite-plus/test";
import { createAuthHttpHandler } from "../../src/auth/http";

type AuthResponseBody = {
	status?: string;
	created?: boolean;
	playerId?: string;
	accessToken?: string;
	refreshToken?: string;
	player?: {
		playerId: string;
		profile: { displayName: string };
		wallet: { gold: number };
	};
};

type HeadersWithGetSetCookie = Headers & {
	getSetCookie?: () => Array<string>;
};

const TEST_NOW = 1_900_000_000_000;
const ALLOWED_ORIGIN = "https://game.example";

function requireResponse(response: Response | null): Response {
	if (!response) {
		throw new Error("route_not_found");
	}
	return response;
}

function createApi(checkRateLimit: (request: Request) => Promise<boolean> = async () => true) {
	return createAuthHttpHandler(
		{
			DB: env.DB,
			AUTH_RATE_LIMITER: { limit: async () => ({ success: true }) },
			FIREBASE_PROJECT_ID: "test-project",
			TELEGRAM_BOT_TOKEN: "test-bot-token",
			ALLOWED_ORIGINS: ALLOWED_ORIGIN,
		},
		{
			now: () => TEST_NOW,
			verifyFirebase: async (idToken) => ({
				provider: "firebase",
				subject: idToken,
			}),
			verifyTelegram: async (rawInitData) => ({
				provider: "telegram",
				subject: rawInitData,
			}),
			checkRateLimit,
		},
	);
}
function createApiWithRateLimiter(
	limit: (input: { key: string }) => Promise<{ success: boolean }>,
) {
	return createAuthHttpHandler(
		{
			DB: env.DB,
			AUTH_RATE_LIMITER: { limit },
			FIREBASE_PROJECT_ID: "test-project",
			TELEGRAM_BOT_TOKEN: "test-bot-token",
			ALLOWED_ORIGINS: ALLOWED_ORIGIN,
		},
		{
			now: () => TEST_NOW,
			verifyFirebase: async (idToken) => ({
				provider: "firebase",
				subject: idToken,
			}),
			verifyTelegram: async (rawInitData) => ({
				provider: "telegram",
				subject: rawInitData,
			}),
		},
	);
}

function getSetCookies(response: Response): Array<string> {
	const headers = response.headers as HeadersWithGetSetCookie;
	if (headers.getSetCookie) {
		return headers.getSetCookie();
	}
	return (response.headers.get("Set-Cookie") ?? "").split(/, (?=__Host-dh_)/);
}

function cookieValue(cookies: Array<string>, name: string): string {
	const cookie = cookies.find((value) => value.startsWith(name + "="));
	const match = cookie ? new RegExp(name + "=([^;]+)").exec(cookie) : null;
	if (!match?.[1]) {
		throw new Error("cookie_not_found");
	}
	return match[1];
}

async function postJson(
	api: ReturnType<typeof createAuthHttpHandler>,
	path: string,
	body: unknown,
	headers: Record<string, string> = {},
): Promise<Response> {
	const response = await api(
		new Request("https://api.example" + path, {
			method: "POST",
			headers: {
				"Content-Type": "application/json",
				...headers,
			},
			body: JSON.stringify(body),
		}),
	);
	return requireResponse(response);
}

it("creates a browser account session after verified Firebase identity and sets protected cookies", async () => {
	const api = createApi();
	const response = requireResponse(
		await api(
			new Request("https://api.example/api/auth/firebase", {
				method: "POST",
				headers: {
					Origin: ALLOWED_ORIGIN,
					Authorization: "Bearer firebase-http-test-" + crypto.randomUUID(),
				},
			}),
		),
	);
	expect(response.status).toBe(200);
	const body = await response.json<AuthResponseBody>();
	expect(body.status).toBe("ok");
	expect(body.created).toBe(true);
	expect(typeof body.playerId).toBe("string");
	expect(typeof body.accessToken).toBe("string");
	expect(body.refreshToken).toBeUndefined();

	const cookies = getSetCookies(response);
	const refreshCookie = cookies.find((value) => value.startsWith("__Host-dh_refresh=")) ?? "";
	const csrfCookie = cookies.find((value) => value.startsWith("__Host-dh_csrf=")) ?? "";
	expect(refreshCookie).toContain("HttpOnly");
	expect(refreshCookie).toContain("Secure");
	expect(refreshCookie).toContain("SameSite=Strict");
	expect(refreshCookie).toContain("Path=/");
	expect(csrfCookie).not.toContain("HttpOnly");
	expect(csrfCookie).toContain("Secure");
	expect(csrfCookie).toContain("SameSite=Strict");
});

it("rejects a browser login with an unapproved or missing Origin", async () => {
	const api = createApi();
	const badOrigin = requireResponse(
		await api(
			new Request("https://api.example/api/auth/firebase", {
				method: "POST",
				headers: {
					Origin: "https://evil.example",
					Authorization: "Bearer ignored",
				},
			}),
		),
	);
	expect(badOrigin.status).toBe(403);

	const missingOrigin = requireResponse(
		await api(
			new Request("https://api.example/api/auth/firebase", {
				method: "POST",
				headers: { Authorization: "Bearer ignored" },
			}),
		),
	);
	expect(missingOrigin.status).toBe(403);
});

it("creates a Telegram session from the verifier result and returns its refresh token only to that client flow", async () => {
	const api = createApi();
	const response = await postJson(api, "/api/auth/telegram", {
		initData: "verified-telegram-init-data-" + crypto.randomUUID(),
	});
	expect(response.status).toBe(200);
	const body = await response.json<AuthResponseBody>();
	expect(body.status).toBe("ok");
	expect(typeof body.playerId).toBe("string");
	expect(typeof body.accessToken).toBe("string");
	expect(typeof body.refreshToken).toBe("string");
	expect(response.headers.get("Set-Cookie")).toBeNull();
});

it("rotates browser refresh only with matching Origin, CSRF cookie and header", async () => {
	const api = createApi();
	const login = requireResponse(
		await api(
			new Request("https://api.example/api/auth/firebase", {
				method: "POST",
				headers: {
					Origin: ALLOWED_ORIGIN,
					Authorization: "Bearer firebase-refresh-test-" + crypto.randomUUID(),
				},
			}),
		),
	);
	const cookies = getSetCookies(login);
	const refreshToken = cookieValue(cookies, "__Host-dh_refresh");
	const csrfToken = cookieValue(cookies, "__Host-dh_csrf");

	const rejected = requireResponse(
		await api(
			new Request("https://api.example/api/auth/refresh", {
				method: "POST",
				headers: {
					Origin: ALLOWED_ORIGIN,
					Cookie: "__Host-dh_refresh=" + refreshToken + "; __Host-dh_csrf=" + csrfToken,
					"X-CSRF-Token": "A".repeat(43),
				},
			}),
		),
	);
	expect(rejected.status).toBe(403);

	const response = requireResponse(
		await api(
			new Request("https://api.example/api/auth/refresh", {
				method: "POST",
				headers: {
					Origin: ALLOWED_ORIGIN,
					Cookie: "__Host-dh_refresh=" + refreshToken + "; __Host-dh_csrf=" + csrfToken,
					"X-CSRF-Token": csrfToken,
				},
			}),
		),
	);
	expect(response.status).toBe(200);
	const body = await response.json<AuthResponseBody>();
	expect(body.refreshToken).toBeUndefined();
	expect(typeof body.accessToken).toBe("string");
	const newCookies = getSetCookies(response);
	expect(cookieValue(newCookies, "__Host-dh_refresh")).not.toBe(refreshToken);
	expect(cookieValue(newCookies, "__Host-dh_csrf")).not.toBe(csrfToken);
});

it("uses the JSON refresh transport only for Telegram sessions", async () => {
	const api = createApi();
	const telegramLogin = await postJson(api, "/api/auth/telegram", {
		initData: "telegram-refresh-test-" + crypto.randomUUID(),
	});
	const telegramBody = await telegramLogin.json<AuthResponseBody>();
	const telegramRefresh = String(telegramBody.refreshToken);
	const telegramRotation = await postJson(api, "/api/auth/refresh", {
		refreshToken: telegramRefresh,
	});
	expect(telegramRotation.status).toBe(200);
	const rotatedBody = await telegramRotation.json<AuthResponseBody>();
	expect(typeof rotatedBody.refreshToken).toBe("string");
	expect(rotatedBody.refreshToken).not.toBe(telegramRefresh);

	const webLogin = requireResponse(
		await api(
			new Request("https://api.example/api/auth/firebase", {
				method: "POST",
				headers: {
					Origin: ALLOWED_ORIGIN,
					Authorization: "Bearer web-refresh-transport-test-" + crypto.randomUUID(),
				},
			}),
		),
	);
	const webRefresh = cookieValue(getSetCookies(webLogin), "__Host-dh_refresh");
	const crossClient = await postJson(api, "/api/auth/refresh", {
		refreshToken: webRefresh,
	});
	expect(crossClient.status).toBe(401);
});

it("returns only the authenticated player's profile, progress and wallet", async () => {
	const api = createApi();
	const login = requireResponse(
		await api(
			new Request("https://api.example/api/auth/firebase", {
				method: "POST",
				headers: {
					Origin: ALLOWED_ORIGIN,
					Authorization: "Bearer me-test-" + crypto.randomUUID(),
				},
			}),
		),
	);
	const loginBody = await login.json<AuthResponseBody>();
	const accessToken = String(loginBody.accessToken);
	const playerId = String(loginBody.playerId);

	const response = requireResponse(
		await api(
			new Request("https://api.example/api/me?playerId=attacker-selected-id", {
				headers: { Authorization: "Bearer " + accessToken },
			}),
		),
	);
	expect(response.status).toBe(200);
	const body = await response.json<AuthResponseBody>();
	expect(body.player?.playerId).toBe(playerId);
	expect(body.player?.profile.displayName).toBe("Игрок");
	expect(body.player?.wallet.gold).toBe(0);
});

it("revokes all sessions of the authenticated player without affecting another player", async () => {
	const api = createApi();

	async function login(identity: string): Promise<string> {
		const response = requireResponse(
			await api(
				new Request("https://api.example/api/auth/firebase", {
					method: "POST",
					headers: {
						Origin: ALLOWED_ORIGIN,
						Authorization: "Bearer " + identity,
					},
				}),
			),
		);
		expect(response.status).toBe(200);
		const body = await response.json<AuthResponseBody>();
		return String(body.accessToken);
	}

	const playerIdentity = "logout-all-player-" + crypto.randomUUID();
	const firstPlayerSession = await login(playerIdentity);
	const secondPlayerSession = await login(playerIdentity);
	const otherPlayerSession = await login("other-player-" + crypto.randomUUID());

	const logoutAll = requireResponse(
		await api(
			new Request("https://api.example/api/auth/logout-all", {
				method: "POST",
				headers: {
					Authorization: "Bearer " + firstPlayerSession,
					Origin: ALLOWED_ORIGIN,
				},
			}),
		),
	);

	expect(logoutAll.status).toBe(200);
	const logoutBody = await logoutAll.json<{ status: string; revokedSessions: number }>();
	expect(logoutBody.status).toBe("ok");
	expect(logoutBody.revokedSessions).toBe(2);

	for (const accessToken of [firstPlayerSession, secondPlayerSession]) {
		const response = requireResponse(
			await api(
				new Request("https://api.example/api/me", {
					headers: { Authorization: "Bearer " + accessToken },
				}),
			),
		);
		expect(response.status).toBe(401);
	}

	const otherPlayerResponse = requireResponse(
		await api(
			new Request("https://api.example/api/me", {
				headers: { Authorization: "Bearer " + otherPlayerSession },
			}),
		),
	);
	expect(otherPlayerResponse.status).toBe(200);
});

it("revokes the current browser session and clears both cookies on logout", async () => {
	const api = createApi();
	const login = requireResponse(
		await api(
			new Request("https://api.example/api/auth/firebase", {
				method: "POST",
				headers: {
					Origin: ALLOWED_ORIGIN,
					Authorization: "Bearer logout-test-" + crypto.randomUUID(),
				},
			}),
		),
	);
	const loginBody = await login.json<AuthResponseBody>();
	const accessToken = String(loginBody.accessToken);

	const logout = requireResponse(
		await api(
			new Request("https://api.example/api/auth/logout", {
				method: "POST",
				headers: { Authorization: "Bearer " + accessToken, Origin: ALLOWED_ORIGIN },
			}),
		),
	);
	expect(logout.status).toBe(200);
	const cleared = getSetCookies(logout);
	expect(
		cleared.some(
			(cookie) => cookie.startsWith("__Host-dh_refresh=;") && cookie.includes("Max-Age=0"),
		),
	).toBe(true);
	expect(
		cleared.some((cookie) => cookie.startsWith("__Host-dh_csrf=;") && cookie.includes("Max-Age=0")),
	).toBe(true);

	const me = requireResponse(
		await api(
			new Request("https://api.example/api/me", {
				headers: { Authorization: "Bearer " + accessToken },
			}),
		),
	);
	expect(me.status).toBe(401);
});

it("returns a JSON 405 for unsupported auth methods and a strict CORS preflight", async () => {
	const api = createApi();
	const wrongMethod = requireResponse(
		await api(new Request("https://api.example/api/auth/telegram")),
	);
	expect(wrongMethod.status).toBe(405);

	const preflight = requireResponse(
		await api(
			new Request("https://api.example/api/auth/telegram", {
				method: "OPTIONS",
				headers: {
					Origin: ALLOWED_ORIGIN,
					"Access-Control-Request-Method": "POST",
					"Access-Control-Request-Headers": "authorization,content-type",
				},
			}),
		),
	);
	expect(preflight.status).toBe(204);
	expect(preflight.headers.get("Access-Control-Allow-Origin")).toBe(ALLOWED_ORIGIN);
});

it("rejects CORS preflight methods that are unsupported by the requested route", async () => {
	const api = createApi();

	const telegramGet = requireResponse(
		await api(
			new Request("https://api.example/api/auth/telegram", {
				method: "OPTIONS",
				headers: {
					Origin: ALLOWED_ORIGIN,
					"Access-Control-Request-Method": "GET",
				},
			}),
		),
	);

	expect(telegramGet.status).toBe(405);

	const mePost = requireResponse(
		await api(
			new Request("https://api.example/api/me", {
				method: "OPTIONS",
				headers: {
					Origin: ALLOWED_ORIGIN,
					"Access-Control-Request-Method": "POST",
				},
			}),
		),
	);

	expect(mePost.status).toBe(405);
});

it("rejects auth requests with 429 before parsing or verifying when the source limit is reached", async () => {
	const api = createApi(async () => false);
	const response = await postJson(
		api,
		"/api/auth/telegram",
		{ invalid: true },
		{ Origin: ALLOWED_ORIGIN },
	);
	expect(response.status).toBe(429);
	expect(response.headers.get("Retry-After")).toBe("60");
	const body = await response.json<AuthResponseBody>();
	expect(body.status).toBe("error");
});

it("uses the default Cloudflare rate limiter with the client IP key", async () => {
	let receivedKey: string | undefined;

	const api = createApiWithRateLimiter(async ({ key }) => {
		receivedKey = key;
		return { success: true };
	});

	const response = await postJson(
		api,
		"/api/auth/telegram",
		{ invalid: true },
		{ "CF-Connecting-IP": "203.0.113.10" },
	);

	expect(receivedKey).toBe("auth:203.0.113.10");
	expect(response.status).toBe(400);
});

it("returns 429 when the default Cloudflare rate limiter rejects a request", async () => {
	const api = createApiWithRateLimiter(async () => ({ success: false }));

	const response = await postJson(
		api,
		"/api/auth/telegram",
		{ invalid: true },
		{ "CF-Connecting-IP": "203.0.113.11" },
	);

	expect(response.status).toBe(429);
	expect(response.headers.get("Retry-After")).toBe("60");
});

it("fails closed when the client IP is missing", async () => {
	let limiterCalled = false;

	const api = createApiWithRateLimiter(async () => {
		limiterCalled = true;
		return { success: true };
	});

	const response = await postJson(api, "/api/auth/telegram", { invalid: true });

	expect(response.status).toBe(503);
	expect(limiterCalled).toBe(false);
});

it("fails closed when the client IP exceeds the maximum length", async () => {
	let limiterCalled = false;

	const api = createApiWithRateLimiter(async () => {
		limiterCalled = true;
		return { success: true };
	});

	const response = await postJson(
		api,
		"/api/auth/telegram",
		{ invalid: true },
		{ "CF-Connecting-IP": "1".repeat(65) },
	);

	expect(response.status).toBe(503);
	expect(limiterCalled).toBe(false);
});

it("fails closed when the Cloudflare rate limiter throws an error", async () => {
	const api = createApiWithRateLimiter(async () => {
		throw new Error("rate_limiter_failure");
	});

	const response = await postJson(
		api,
		"/api/auth/telegram",
		{ invalid: true },
		{ "CF-Connecting-IP": "203.0.113.12" },
	);

	expect(response.status).toBe(503);
});
