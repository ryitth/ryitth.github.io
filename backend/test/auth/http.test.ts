import { env } from "cloudflare:workers";
import { expect, it } from "vite-plus/test";
import { createAuthHttpHandler } from "../../src/auth/http";

const TEST_NOW = 1_900_000_000_000;
const ALLOWED_ORIGIN = "https://game.example";

function createApi() {
	return createAuthHttpHandler(
		{
			DB: env.DB,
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

function getSetCookies(response: Response): string[] {
	const headers = response.headers as Headers & { getSetCookie?: () => string[] };
	if (headers.getSetCookie) {
		return headers.getSetCookie();
	}
	return (response.headers.get("Set-Cookie") ?? "").split(/, (?=__Host-dh_)/);
}

function cookieValue(cookies: string[], name: string): string {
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
) {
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
	if (!response) {
		throw new Error("route_not_found");
	}
	return response;
}

it("creates a browser account session after verified Firebase identity and sets protected cookies", async () => {
	const api = createApi();
	const response = await api(
		new Request("https://api.example/api/auth/firebase", {
			method: "POST",
			headers: {
				Origin: ALLOWED_ORIGIN,
				Authorization: "Bearer firebase-http-test-" + crypto.randomUUID(),
			},
		}),
	);
	expect(response?.status).toBe(200);
	const body = await response?.json() as Record<string, unknown>;
	expect(body.status).toBe("ok");
	expect(body.created).toBe(true);
	expect(typeof body.playerId).toBe("string");
	expect(typeof body.accessToken).toBe("string");
	expect(body.refreshToken).toBeUndefined();

	const cookies = getSetCookies(response as Response);
	const refreshCookie = cookies.find((value) => value.startsWith("__Host-dh_refresh="));
	const csrfCookie = cookies.find((value) => value.startsWith("__Host-dh_csrf="));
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
	const badOrigin = await api(
		new Request("https://api.example/api/auth/firebase", {
			method: "POST",
			headers: {
				Origin: "https://evil.example",
				Authorization: "Bearer ignored",
			},
		}),
	);
	expect(badOrigin?.status).toBe(403);

	const missingOrigin = await api(
		new Request("https://api.example/api/auth/firebase", {
			method: "POST",
			headers: { Authorization: "Bearer ignored" },
		}),
	);
	expect(missingOrigin?.status).toBe(403);
});

it("creates a Telegram session from the verifier result and returns its refresh token only to that client flow", async () => {
	const api = createApi();
	const response = await postJson(
		api,
		"/api/auth/telegram",
		{ initData: "verified-telegram-init-data-" + crypto.randomUUID() },
	);
	expect(response.status).toBe(200);
	const body = await response.json() as Record<string, unknown>;
	expect(body.status).toBe("ok");
	expect(typeof body.playerId).toBe("string");
	expect(typeof body.accessToken).toBe("string");
	expect(typeof body.refreshToken).toBe("string");
	expect(response.headers.get("Set-Cookie")).toBeNull();
});

it("rotates browser refresh only with matching Origin, CSRF cookie and header", async () => {
	const api = createApi();
	const login = await api(
		new Request("https://api.example/api/auth/firebase", {
			method: "POST",
			headers: {
				Origin: ALLOWED_ORIGIN,
				Authorization: "Bearer firebase-refresh-test-" + crypto.randomUUID(),
			},
		}),
	);
	const cookies = getSetCookies(login as Response);
	const refreshToken = cookieValue(cookies, "__Host-dh_refresh");
	const csrfToken = cookieValue(cookies, "__Host-dh_csrf");

	const rejected = await api(
		new Request("https://api.example/api/auth/refresh", {
			method: "POST",
			headers: {
				Origin: ALLOWED_ORIGIN,
				Cookie: "__Host-dh_refresh=" + refreshToken + "; __Host-dh_csrf=" + csrfToken,
				"X-CSRF-Token": "A".repeat(43),
			},
		}),
	);
	expect(rejected?.status).toBe(403);

	const response = await api(
		new Request("https://api.example/api/auth/refresh", {
			method: "POST",
			headers: {
				Origin: ALLOWED_ORIGIN,
				Cookie: "__Host-dh_refresh=" + refreshToken + "; __Host-dh_csrf=" + csrfToken,
				"X-CSRF-Token": csrfToken,
			},
		}),
	);
	expect(response?.status).toBe(200);
	const body = await response?.json() as Record<string, unknown>;
	expect(body.refreshToken).toBeUndefined();
	expect(typeof body.accessToken).toBe("string");
	const newCookies = getSetCookies(response as Response);
	expect(cookieValue(newCookies, "__Host-dh_refresh")).not.toBe(refreshToken);
	expect(cookieValue(newCookies, "__Host-dh_csrf")).not.toBe(csrfToken);
});

it("uses the JSON refresh transport only for Telegram sessions", async () => {
	const api = createApi();
	const telegramLogin = await postJson(
		api,
		"/api/auth/telegram",
		{ initData: "telegram-refresh-test-" + crypto.randomUUID() },
	);
	const telegramBody = await telegramLogin.json() as Record<string, unknown>;
	const telegramRefresh = String(telegramBody.refreshToken);
	const telegramRotation = await postJson(api, "/api/auth/refresh", {
		refreshToken: telegramRefresh,
	});
	expect(telegramRotation.status).toBe(200);
	const rotatedBody = await telegramRotation.json() as Record<string, unknown>;
	expect(typeof rotatedBody.refreshToken).toBe("string");
	expect(rotatedBody.refreshToken).not.toBe(telegramRefresh);

	const webLogin = await api(
		new Request("https://api.example/api/auth/firebase", {
			method: "POST",
			headers: {
				Origin: ALLOWED_ORIGIN,
				Authorization: "Bearer web-refresh-transport-test-" + crypto.randomUUID(),
			},
		}),
	);
	const webRefresh = cookieValue(getSetCookies(webLogin as Response), "__Host-dh_refresh");
	const crossClient = await postJson(api, "/api/auth/refresh", {
		refreshToken: webRefresh,
	});
	expect(crossClient.status).toBe(401);
});

it("returns only the authenticated player's profile, progress and wallet", async () => {
	const api = createApi();
	const login = await api(
		new Request("https://api.example/api/auth/firebase", {
			method: "POST",
			headers: {
				Origin: ALLOWED_ORIGIN,
				Authorization: "Bearer me-test-" + crypto.randomUUID(),
			},
		}),
	);
	const loginBody = await login.json() as Record<string, unknown>;
	const accessToken = String(loginBody.accessToken);
	const playerId = String(loginBody.playerId);

	const response = await api(
		new Request("https://api.example/api/me?playerId=attacker-selected-id", {
			headers: { Authorization: "Bearer " + accessToken },
		}),
	);
	expect(response?.status).toBe(200);
	const body = await response?.json() as {
		player: { playerId: string; profile: { displayName: string }; wallet: { gold: number } };
	};
	expect(body.player.playerId).toBe(playerId);
	expect(body.player.profile.displayName).toBe("Игрок");
	expect(body.player.wallet.gold).toBe(0);
});

it("revokes the current browser session and clears both cookies on logout", async () => {
	const api = createApi();
	const login = await api(
		new Request("https://api.example/api/auth/firebase", {
			method: "POST",
			headers: {
				Origin: ALLOWED_ORIGIN,
				Authorization: "Bearer logout-test-" + crypto.randomUUID(),
			},
		}),
	);
	const loginBody = await login.json() as Record<string, unknown>;
	const accessToken = String(loginBody.accessToken);

	const logout = await api(
		new Request("https://api.example/api/auth/logout", {
			method: "POST",
			headers: { Authorization: "Bearer " + accessToken, Origin: ALLOWED_ORIGIN },
		}),
	);
	expect(logout?.status).toBe(200);
	const cleared = getSetCookies(logout as Response);
	expect(cleared.some((cookie) => cookie.startsWith("__Host-dh_refresh=;") && cookie.includes("Max-Age=0"))).toBe(true);
	expect(cleared.some((cookie) => cookie.startsWith("__Host-dh_csrf=;") && cookie.includes("Max-Age=0"))).toBe(true);

	const me = await api(
		new Request("https://api.example/api/me", {
			headers: { Authorization: "Bearer " + accessToken },
		}),
	);
	expect(me?.status).toBe(401);
});

it("returns a JSON 405 for unsupported auth methods and a strict CORS preflight", async () => {
	const api = createApi();
	const wrongMethod = await api(new Request("https://api.example/api/auth/telegram"));
	expect(wrongMethod?.status).toBe(405);

	const preflight = await api(
		new Request("https://api.example/api/auth/telegram", {
			method: "OPTIONS",
			headers: {
				Origin: ALLOWED_ORIGIN,
				"Access-Control-Request-Method": "POST",
				"Access-Control-Request-Headers": "authorization,content-type",
			},
		}),
	);
	expect(preflight?.status).toBe(204);
	expect(preflight?.headers.get("Access-Control-Allow-Origin")).toBe(ALLOWED_ORIGIN);
});

