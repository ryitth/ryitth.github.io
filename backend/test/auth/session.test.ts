import { env } from "cloudflare:workers";
import { expect, it } from "vite-plus/test";
import { getOrCreatePlayerForVerifiedIdentity } from "../../src/account";
import {
	authenticateAccessToken,
	createSession,
	validateWebRefreshCsrf,
	revokeAllPlayerSessions,
	revokeSession,
	rotateRefreshToken,
} from "../../src/auth/session";

const TEST_NOW = 1_900_000_000_000;

async function createPlayer(provider = "telegram"): Promise<string> {
	const result = await getOrCreatePlayerForVerifiedIdentity(env.DB, {
		provider,
		subject: "session-test-" + crypto.randomUUID(),
	});
	return result.playerId;
}

async function createTestSession(
	playerId: string,
	clientType: "web" | "telegram" | "pwa" | "native" = "telegram",
	provider = "telegram",
) {
	return createSession(env.DB, playerId, provider, clientType, {
		now: () => TEST_NOW,
	});
}

async function getSessionRow(sessionId: string) {
	return env.DB.prepare(
		`SELECT session_id, player_id, client_type, auth_provider,
						created_at, last_refreshed_at, idle_expires_at, absolute_expires_at,
						access_token_hash, access_expires_at, refresh_token_hash,
						previous_refresh_token_hash, generation, csrf_token_hash,
						revoked_at, revoke_reason
		FROM player_sessions WHERE session_id = ?`,
	)
		.bind(sessionId)
		.first<{
			session_id: string;
			player_id: string;
			client_type: string;
			auth_provider: string;
			created_at: number;
			last_refreshed_at: number;
			idle_expires_at: number;
			absolute_expires_at: number;
			access_token_hash: string;
			access_expires_at: number;
			refresh_token_hash: string;
			previous_refresh_token_hash: string | null;
			generation: number;
			csrf_token_hash: string | null;
			revoked_at: number | null;
			revoke_reason: string | null;
		}>();
}

async function sha256Hex(value: string): Promise<string> {
	const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(value));
	return Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, "0")).join("");
}

it("creates opaque tokens and persists only their hashes", async () => {
	const playerId = await createPlayer();
	const session = await createTestSession(playerId, "web");
	const row = await getSessionRow(session.sessionId);

	expect(session.accessToken).toMatch(/^[A-Za-z0-9_-]{43}$/);
	expect(session.refreshToken).toMatch(/^[A-Za-z0-9_-]{43}$/);
	expect(session.accessToken).not.toBe(session.refreshToken);
	expect(session.csrfToken).toMatch(/^[A-Za-z0-9_-]{43}$/);
	expect(row?.access_token_hash).toBe(await sha256Hex(session.accessToken));
	expect(row?.refresh_token_hash).toBe(await sha256Hex(session.refreshToken));
	expect(row?.csrf_token_hash).toBe(await sha256Hex(session.csrfToken ?? ""));
	expect(row?.access_token_hash).not.toBe(session.accessToken);
	expect(row?.refresh_token_hash).not.toBe(session.refreshToken);
	expect(row?.generation).toBe(0);
});

it("validates the current web CSRF token and enforces the expected refresh client", async () => {
	const playerId = await createPlayer();
	const session = await createTestSession(playerId, "web");

	expect(
		await validateWebRefreshCsrf(env.DB, session.refreshToken, session.csrfToken, {
			now: () => TEST_NOW + 1,
		}),
	).toBe(true);
	expect(
		await validateWebRefreshCsrf(env.DB, session.refreshToken, "A".repeat(43), {
			now: () => TEST_NOW + 1,
		}),
	).toBe(false);
	expect(
		await validateWebRefreshCsrf(env.DB, "malformed", session.csrfToken, {
			now: () => TEST_NOW + 1,
		}),
	).toBe(false);

	await expect(
		rotateRefreshToken(env.DB, session.refreshToken, {
			now: () => TEST_NOW + 2,
			expectedClientType: "telegram",
		}),
	).rejects.toThrow("invalid_session");

	const rotated = await rotateRefreshToken(env.DB, session.refreshToken, {
		now: () => TEST_NOW + 3,
		expectedClientType: "web",
	});
	expect(
		await validateWebRefreshCsrf(env.DB, session.refreshToken, session.csrfToken, {
			now: () => TEST_NOW + 4,
		}),
	).toBe(false);
	expect(
		await validateWebRefreshCsrf(env.DB, rotated.refreshToken, rotated.csrfToken, {
			now: () => TEST_NOW + 4,
		}),
	).toBe(true);
});

it("resolves the server-side player from an access token, not a client playerId", async () => {
	const playerId = await createPlayer();
	const otherPlayerId = await createPlayer();
	const session = await createTestSession(playerId);
	const identity = await authenticateAccessToken(env.DB, session.accessToken, {
		now: () => TEST_NOW + 1,
	});

	expect(identity.playerId).toBe(playerId);
	expect(identity.playerId).not.toBe(otherPlayerId);
});

it("rejects malformed, unknown, expired and revoked access tokens", async () => {
	const playerId = await createPlayer();
	await expect(
		authenticateAccessToken(env.DB, "not-a-session-token", { now: () => TEST_NOW + 1 }),
	).rejects.toThrow("invalid_session");

	await expect(
		authenticateAccessToken(env.DB, "A".repeat(43), { now: () => TEST_NOW + 1 }),
	).rejects.toThrow("invalid_session");

	const expiredSession = await createSession(env.DB, playerId, "telegram", "telegram", {
		now: () => TEST_NOW,
		accessTtlMs: 1000,
	});
	await expect(
		authenticateAccessToken(env.DB, expiredSession.accessToken, {
			now: () => expiredSession.accessExpiresAt,
		}),
	).rejects.toThrow("invalid_session");
	const renewedAfterAccessExpiry = await rotateRefreshToken(env.DB, expiredSession.refreshToken, {
		now: () => expiredSession.accessExpiresAt,
	});
	expect(
		(
			await authenticateAccessToken(env.DB, renewedAfterAccessExpiry.accessToken, {
				now: () => expiredSession.accessExpiresAt + 1,
			})
		).playerId,
	).toBe(playerId);

	const revokedSession = await createTestSession(playerId);
	expect(await revokeSession(env.DB, revokedSession.sessionId, TEST_NOW + 2)).toBe(true);
	await expect(
		authenticateAccessToken(env.DB, revokedSession.accessToken, { now: () => TEST_NOW + 3 }),
	).rejects.toThrow("invalid_session");
});

it("rotates tokens, invalidates the old access token and keeps absolute expiry", async () => {
	const playerId = await createPlayer();
	const session = await createTestSession(playerId, "web");
	const rotated = await rotateRefreshToken(env.DB, session.refreshToken, {
		now: () => TEST_NOW + 1,
	});
	const row = await getSessionRow(session.sessionId);

	expect(rotated.refreshToken).not.toBe(session.refreshToken);
	expect(rotated.accessToken).not.toBe(session.accessToken);
	expect(rotated.absoluteExpiresAt).toBe(session.absoluteExpiresAt);
	expect(rotated.csrfToken).toBeTruthy();
	expect(row?.generation).toBe(1);
	expect(row?.previous_refresh_token_hash).toBe(await sha256Hex(session.refreshToken));
	expect(row?.refresh_token_hash).toBe(await sha256Hex(rotated.refreshToken));
	await expect(
		authenticateAccessToken(env.DB, session.accessToken, { now: () => TEST_NOW + 2 }),
	).rejects.toThrow("invalid_session");
	expect(
		(await authenticateAccessToken(env.DB, rotated.accessToken, { now: () => TEST_NOW + 2 }))
			.playerId,
	).toBe(playerId);
});

it("revokes a session when its immediately previous refresh token is replayed", async () => {
	const playerId = await createPlayer();
	const session = await createTestSession(playerId);
	const rotated = await rotateRefreshToken(env.DB, session.refreshToken, {
		now: () => TEST_NOW + 1,
	});

	await expect(
		rotateRefreshToken(env.DB, session.refreshToken, { now: () => TEST_NOW + 2 }),
	).rejects.toThrow("invalid_session");
	await expect(
		authenticateAccessToken(env.DB, rotated.accessToken, { now: () => TEST_NOW + 3 }),
	).rejects.toThrow("invalid_session");

	const row = await getSessionRow(session.sessionId);
	expect(row?.revoked_at).toBe(TEST_NOW + 2);
	expect(row?.revoke_reason).toBe("refresh_reuse");
});

it("expires sessions at the idle timeout and absolute timeout", async () => {
	const playerId = await createPlayer();
	const idleSession = await createSession(env.DB, playerId, "telegram", "telegram", {
		now: () => TEST_NOW,
		refreshIdleTtlMs: 5000,
		absoluteTtlMs: 20_000,
	});
	await expect(
		rotateRefreshToken(env.DB, idleSession.refreshToken, { now: () => TEST_NOW + 5000 }),
	).rejects.toThrow("invalid_session");

	const absoluteSession = await createSession(env.DB, playerId, "telegram", "telegram", {
		now: () => TEST_NOW,
		refreshIdleTtlMs: 20_000,
		absoluteTtlMs: 5000,
	});
	const refreshed = await rotateRefreshToken(env.DB, absoluteSession.refreshToken, {
		now: () => TEST_NOW + 4000,
		refreshIdleTtlMs: 20_000,
	});
	expect(refreshed.absoluteExpiresAt).toBe(absoluteSession.absoluteExpiresAt);
	expect(refreshed.refreshExpiresAt).toBe(absoluteSession.absoluteExpiresAt);
	await expect(
		rotateRefreshToken(env.DB, refreshed.refreshToken, {
			now: () => absoluteSession.absoluteExpiresAt,
			refreshIdleTtlMs: 20_000,
		}),
	).rejects.toThrow("invalid_session");
});

it("prevents creating a session for an identity not linked to the player", async () => {
	const playerId = await createPlayer("telegram");
	await expect(
		createSession(env.DB, playerId, "firebase", "web", { now: () => TEST_NOW }),
	).rejects.toThrow("player_not_available_for_session");
});

it("revokes one session without affecting another and supports logout-all", async () => {
	const playerId = await createPlayer();
	const otherPlayerId = await createPlayer();
	const first = await createTestSession(playerId);
	const second = await createTestSession(playerId, "pwa");
	const otherPlayerSession = await createTestSession(otherPlayerId);

	expect(await revokeSession(env.DB, first.sessionId, TEST_NOW + 1)).toBe(true);
	await expect(
		authenticateAccessToken(env.DB, first.accessToken, { now: () => TEST_NOW + 2 }),
	).rejects.toThrow("invalid_session");
	expect(
		(await authenticateAccessToken(env.DB, second.accessToken, { now: () => TEST_NOW + 2 }))
			.playerId,
	).toBe(playerId);

	expect(await revokeAllPlayerSessions(env.DB, playerId, TEST_NOW + 3)).toBe(1);
	await expect(
		authenticateAccessToken(env.DB, second.accessToken, { now: () => TEST_NOW + 4 }),
	).rejects.toThrow("invalid_session");
	expect(
		(
			await authenticateAccessToken(env.DB, otherPlayerSession.accessToken, {
				now: () => TEST_NOW + 4,
			})
		).playerId,
	).toBe(otherPlayerId);
});

it("fails closed when the same refresh token is used concurrently", async () => {
	const playerId = await createPlayer();
	const session = await createTestSession(playerId);
	const results = await Promise.allSettled([
		rotateRefreshToken(env.DB, session.refreshToken, { now: () => TEST_NOW + 1 }),
		rotateRefreshToken(env.DB, session.refreshToken, { now: () => TEST_NOW + 1 }),
	]);

	expect(results.filter((result) => result.status === "fulfilled")).toHaveLength(1);
	expect(results.filter((result) => result.status === "rejected")).toHaveLength(1);
	const row = await getSessionRow(session.sessionId);
	expect(row?.revoked_at).toBe(TEST_NOW + 1);
	expect(row?.revoke_reason).toBe("refresh_reuse");
});

it("revokes a session when its player becomes locked", async () => {
	const playerId = await createPlayer();
	const session = await createTestSession(playerId);
	await env.DB.prepare("UPDATE players SET status = 'locked' WHERE player_id = ?")
		.bind(playerId)
		.run();

	await expect(
		authenticateAccessToken(env.DB, session.accessToken, { now: () => TEST_NOW + 1 }),
	).rejects.toThrow("invalid_session");
	const row = await getSessionRow(session.sessionId);
	expect(row?.revoke_reason).toBe("player_inactive");
});
