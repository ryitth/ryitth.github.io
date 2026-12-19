const ACCESS_TTL_MS = 15 * 60 * 1000;
const REFRESH_IDLE_TTL_MS = 30 * 24 * 60 * 60 * 1000;
const ABSOLUTE_TTL_MS = 90 * 24 * 60 * 60 * 1000;
const TOKEN_BYTES = 32;
const TOKEN_PATTERN = /^[A-Za-z0-9_-]{43}$/;
const PROVIDER_PATTERN = /^[a-z][a-z0-9_-]{1,31}$/;
const encoder = new TextEncoder();

export type SessionClientType = "web" | "telegram" | "pwa" | "native";

export type SessionOptions = {
	now?: () => number;
	accessTtlMs?: number;
	refreshIdleTtlMs?: number;
	absoluteTtlMs?: number;
	expectedClientType?: SessionClientType;
};

export type CreatedSession = {
	sessionId: string;
	playerId: string;
	clientType: SessionClientType;
	accessToken: string;
	refreshToken: string;
	csrfToken?: string;
	accessExpiresAt: number;
	refreshExpiresAt: number;
	absoluteExpiresAt: number;
};

export type AuthenticatedSession = {
	sessionId: string;
	playerId: string;
	clientType: SessionClientType;
	authProvider: string;
};

type SessionRow = {
	session_id: string;
	player_id: string;
	client_type: SessionClientType;
	auth_provider: string;
	created_at: number;
	idle_expires_at: number;
	absolute_expires_at: number;
	access_expires_at: number;
	refresh_token_hash: string;
	previous_refresh_token_hash: string | null;
	generation: number;
	revoked_at: number | null;
	player_status: string;
};

type UpdateResult = {
	meta: {
		changes: number;
	};
};

function sessionError(): Error {
	return new Error("invalid_session");
}

function isClientType(value: string): value is SessionClientType {
	return value === "web" || value === "telegram" || value === "pwa" || value === "native";
}

function assertPositiveDuration(value: number): void {
	if (!Number.isSafeInteger(value) || value <= 0) {
		throw new Error("invalid_session_configuration");
	}
}

function createOpaqueToken(): string {
	const bytes = crypto.getRandomValues(new Uint8Array(TOKEN_BYTES));
	let binary = "";
	for (const byte of bytes) {
		binary += String.fromCharCode(byte);
	}
	return btoa(binary).replaceAll("+", "-").replaceAll("/", "_").replaceAll("=", "");
}

function bytesToHex(bytes: Uint8Array): string {
	return Array.from(bytes, (byte) => byte.toString(16).padStart(2, "0")).join("");
}

async function hashToken(token: string): Promise<string> {
	const digest = await crypto.subtle.digest("SHA-256", encoder.encode(token));
	return bytesToHex(new Uint8Array(digest));
}

function validateToken(token: unknown): asserts token is string {
	if (typeof token !== "string" || !TOKEN_PATTERN.test(token)) {
		throw sessionError();
	}
}

function getNow(options: SessionOptions): number {
	const now = (options.now ?? Date.now)();
	if (!Number.isSafeInteger(now) || now < 0) {
		throw new Error("invalid_session_clock");
	}
	return now;
}

function getDurations(options: SessionOptions) {
	const accessTtlMs = options.accessTtlMs ?? ACCESS_TTL_MS;
	const refreshIdleTtlMs = options.refreshIdleTtlMs ?? REFRESH_IDLE_TTL_MS;
	const absoluteTtlMs = options.absoluteTtlMs ?? ABSOLUTE_TTL_MS;
	assertPositiveDuration(accessTtlMs);
	assertPositiveDuration(refreshIdleTtlMs);
	assertPositiveDuration(absoluteTtlMs);
	return { accessTtlMs, refreshIdleTtlMs, absoluteTtlMs };
}

function tokenPair() {
	const accessToken = createOpaqueToken();
	let refreshToken = createOpaqueToken();
	while (refreshToken === accessToken) {
		refreshToken = createOpaqueToken();
	}
	return { accessToken, refreshToken };
}

async function revokeById(
	db: D1Database,
	sessionId: string,
	reason: "logout" | "logout_all" | "refresh_reuse" | "expired" | "player_inactive",
	now: number,
): Promise<void> {
	await db
		.prepare(
			`UPDATE player_sessions
		 SET revoked_at = ?, revoke_reason = ?
		 WHERE session_id = ? AND revoked_at IS NULL`,
		)
		.bind(now, reason, sessionId)
		.run();
}

/**
 * Creates a Dead Heat application session for a player reached through a
 * verified provider identity. The identity must already be linked to the player.
 * Only SHA-256 token hashes are persisted.
 */
export async function createSession(
	db: D1Database,
	playerId: string,
	authProvider: string,
	clientType: SessionClientType,
	options: SessionOptions = {},
): Promise<CreatedSession> {
	if (
		typeof playerId !== "string" ||
		playerId.length === 0 ||
		playerId.length > 128 ||
		typeof authProvider !== "string" ||
		!PROVIDER_PATTERN.test(authProvider) ||
		!isClientType(clientType)
	) {
		throw new Error("invalid_session_input");
	}

	const now = getNow(options);
	const { accessTtlMs, refreshIdleTtlMs, absoluteTtlMs } = getDurations(options);
	const absoluteExpiresAt = now + absoluteTtlMs;
	const idleExpiresAt = Math.min(now + refreshIdleTtlMs, absoluteExpiresAt);
	const accessExpiresAt = Math.min(now + accessTtlMs, idleExpiresAt, absoluteExpiresAt);
	const { accessToken, refreshToken } = tokenPair();
	const csrfToken = clientType === "web" ? createOpaqueToken() : undefined;
	const [accessHash, refreshHash, csrfHash] = await Promise.all([
		hashToken(accessToken),
		hashToken(refreshToken),
		csrfToken ? hashToken(csrfToken) : Promise.resolve(null),
	]);
	const sessionId = crypto.randomUUID();

	const result = await db
		.prepare(
			`INSERT INTO player_sessions (
				session_id, player_id, client_type, auth_provider,
				created_at, last_refreshed_at, idle_expires_at, absolute_expires_at,
				access_token_hash, access_expires_at, refresh_token_hash,
				previous_refresh_token_hash, generation, csrf_token_hash
			)
			SELECT ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, NULL, 0, ?
			WHERE EXISTS (
				SELECT 1 FROM players p
				JOIN identities i ON i.player_id = p.player_id
				WHERE p.player_id = ? AND p.status = 'active' AND i.provider = ?
			)`,
		)
		.bind(
			sessionId,
			playerId,
			clientType,
			authProvider,
			now,
			now,
			idleExpiresAt,
			absoluteExpiresAt,
			accessHash,
			accessExpiresAt,
			refreshHash,
			csrfHash,
			playerId,
			authProvider,
		)
		.run();

	if (result.meta.changes !== 1) {
		throw new Error("player_not_available_for_session");
	}

	return {
		sessionId,
		playerId,
		clientType,
		accessToken,
		refreshToken,
		...(csrfToken ? { csrfToken } : null),
		accessExpiresAt,
		refreshExpiresAt: idleExpiresAt,
		absoluteExpiresAt,
	};
}

/**
 * Resolves the player only from a valid server-side session row. The client
 * never supplies a playerId to this function.
 */
export async function authenticateAccessToken(
	db: D1Database,
	accessToken: string,
	options: SessionOptions = {},
): Promise<AuthenticatedSession> {
	validateToken(accessToken);
	const now = getNow(options);
	const accessHash = await hashToken(accessToken);
	const row = await db
		.prepare(
			`SELECT s.session_id, s.player_id, s.client_type, s.auth_provider,
							s.access_expires_at, s.idle_expires_at, s.absolute_expires_at,
							s.revoked_at, p.status AS player_status
			FROM player_sessions s
			JOIN players p ON p.player_id = s.player_id
			WHERE s.access_token_hash = ?
			LIMIT 1`,
		)
		.bind(accessHash)
		.first<{
			session_id: string;
			player_id: string;
			client_type: SessionClientType;
			auth_provider: string;
			access_expires_at: number;
			idle_expires_at: number;
			absolute_expires_at: number;
			revoked_at: number | null;
			player_status: string;
		}>();

	if (
		!row ||
		row.revoked_at !== null ||
		row.player_status !== "active" ||
		row.access_expires_at <= now ||
		row.idle_expires_at <= now ||
		row.absolute_expires_at <= now
	) {
		if (row && row.revoked_at === null && row.player_status !== "active") {
			await revokeById(db, row.session_id, "player_inactive", now);
		} else if (
			row &&
			row.revoked_at === null &&
			(row.idle_expires_at <= now || row.absolute_expires_at <= now)
		) {
			await revokeById(db, row.session_id, "expired", now);
		}
		throw sessionError();
	}

	return {
		sessionId: row.session_id,
		playerId: row.player_id,
		clientType: row.client_type,
		authProvider: row.auth_provider,
	};
}

/**
 * Confirms the browser CSRF cookie/header proof against the current web session.
 * The caller must separately ensure the cookie value equals the X-CSRF-Token header.
 */
export async function validateWebRefreshCsrf(
	db: D1Database,
	refreshToken: unknown,
	csrfToken: unknown,
	options: SessionOptions = {},
): Promise<boolean> {
	if (typeof csrfToken !== "string" || !TOKEN_PATTERN.test(csrfToken)) {
		return false;
	}

	try {
		validateToken(refreshToken);
	} catch {
		return false;
	}

	const now = getNow(options);
	const [refreshHash, csrfHash] = await Promise.all([
		hashToken(refreshToken),
		hashToken(csrfToken),
	]);
	const row = await db
		.prepare(
			`SELECT s.session_id
			FROM player_sessions s
			JOIN players p ON p.player_id = s.player_id
			WHERE s.refresh_token_hash = ?
				AND s.csrf_token_hash = ?
				AND s.client_type = 'web'
				AND s.revoked_at IS NULL
				AND s.idle_expires_at > ?
				AND s.absolute_expires_at > ?
				AND p.status = 'active'
			LIMIT 1`,
		)
		.bind(refreshHash, csrfHash, now, now)
		.first<{ session_id: string }>();

	return row !== null;
}

/**
 * Rotates a refresh token once. A replay of the immediately previous token
 * revokes the whole session. Compare-and-swap is enforced by the UPDATE WHERE
 * predicate; D1 reports the number of changed rows in result.meta.changes.
 */
export async function rotateRefreshToken(
	db: D1Database,
	refreshToken: string,
	options: SessionOptions = {},
): Promise<CreatedSession> {
	validateToken(refreshToken);
	const now = getNow(options);
	const { accessTtlMs, refreshIdleTtlMs } = getDurations(options);
	const refreshHash = await hashToken(refreshToken);

	const row = await db
		.prepare(
			`SELECT s.session_id, s.player_id, s.client_type, s.auth_provider,
							s.created_at, s.idle_expires_at, s.absolute_expires_at,
							s.access_expires_at, s.refresh_token_hash,
							s.previous_refresh_token_hash, s.generation, s.revoked_at,
							p.status AS player_status
			FROM player_sessions s
			JOIN players p ON p.player_id = s.player_id
			WHERE s.refresh_token_hash = ? OR s.previous_refresh_token_hash = ?
			LIMIT 1`,
		)
		.bind(refreshHash, refreshHash)
		.first<SessionRow>();

	if (!row || row.revoked_at !== null) {
		throw sessionError();
	}

	if (options.expectedClientType && row.client_type !== options.expectedClientType) {
		throw sessionError();
	}

	if (row.previous_refresh_token_hash === refreshHash) {
		await revokeById(db, row.session_id, "refresh_reuse", now);
		throw sessionError();
	}

	if (row.refresh_token_hash !== refreshHash) {
		throw sessionError();
	}

	if (row.player_status !== "active") {
		await revokeById(db, row.session_id, "player_inactive", now);
		throw sessionError();
	}

	if (row.idle_expires_at <= now || row.absolute_expires_at <= now) {
		await revokeById(db, row.session_id, "expired", now);
		throw sessionError();
	}

	const idleExpiresAt = Math.min(now + refreshIdleTtlMs, row.absolute_expires_at);
	const accessExpiresAt = Math.min(now + accessTtlMs, idleExpiresAt, row.absolute_expires_at);
	const { accessToken, refreshToken: nextRefreshToken } = tokenPair();
	const csrfToken = row.client_type === "web" ? createOpaqueToken() : undefined;
	const [accessHash, nextRefreshHash, csrfHash] = await Promise.all([
		hashToken(accessToken),
		hashToken(nextRefreshToken),
		csrfToken ? hashToken(csrfToken) : Promise.resolve(null),
	]);

	const update = (await db
		.prepare(
			`UPDATE player_sessions
			SET previous_refresh_token_hash = refresh_token_hash,
					refresh_token_hash = ?,
					access_token_hash = ?,
					access_expires_at = ?,
					last_refreshed_at = ?,
					idle_expires_at = ?,
					generation = generation + 1,
					csrf_token_hash = ?
			WHERE session_id = ?
				AND refresh_token_hash = ?
				AND revoked_at IS NULL
				AND idle_expires_at > ?
				AND absolute_expires_at > ?
				AND EXISTS (
					SELECT 1 FROM players p
					WHERE p.player_id = player_sessions.player_id AND p.status = 'active'
				)`,
		)
		.bind(
			nextRefreshHash,
			accessHash,
			accessExpiresAt,
			now,
			idleExpiresAt,
			csrfHash,
			row.session_id,
			refreshHash,
			now,
			now,
		)
		.run()) as UpdateResult;

	if (update.meta.changes !== 1) {
		const replayRow = await db
			.prepare(
				`SELECT session_id FROM player_sessions
		 WHERE previous_refresh_token_hash = ? AND revoked_at IS NULL
		 LIMIT 1`,
			)
			.bind(refreshHash)
			.first<{ session_id: string }>();
		if (replayRow) {
			await revokeById(db, replayRow.session_id, "refresh_reuse", now);
		}
		throw sessionError();
	}

	return {
		sessionId: row.session_id,
		playerId: row.player_id,
		clientType: row.client_type,
		accessToken,
		refreshToken: nextRefreshToken,
		...(csrfToken ? { csrfToken } : null),
		accessExpiresAt,
		refreshExpiresAt: idleExpiresAt,
		absoluteExpiresAt: row.absolute_expires_at,
	};
}

export async function revokeSession(
	db: D1Database,
	sessionId: string,
	now = Date.now(),
): Promise<boolean> {
	if (typeof sessionId !== "string" || sessionId.length === 0) {
		throw new Error("invalid_session_id");
	}
	const result = await db
		.prepare(
			`UPDATE player_sessions
		 SET revoked_at = ?, revoke_reason = 'logout'
		 WHERE session_id = ? AND revoked_at IS NULL`,
		)
		.bind(now, sessionId)
		.run();
	return result.meta.changes === 1;
}

export async function revokeAllPlayerSessions(
	db: D1Database,
	playerId: string,
	now = Date.now(),
): Promise<number> {
	if (typeof playerId !== "string" || playerId.length === 0) {
		throw new Error("invalid_player_id");
	}
	const result = await db
		.prepare(
			`UPDATE player_sessions
		 SET revoked_at = ?, revoke_reason = 'logout_all'
		 WHERE player_id = ? AND revoked_at IS NULL`,
		)
		.bind(now, playerId)
		.run();
	return result.meta.changes;
}
