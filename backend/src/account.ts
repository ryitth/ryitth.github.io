export type VerifiedIdentity = {
	provider: string;
	subject: string;
};

export type PlayerAccountResult = {
	playerId: string;
	created: boolean;
};

type IdentityRow = {
	player_id: string;
};

const DEFAULT_PROFILE = {
	displayName: "Игрок",
	zombieName: "BOBBY",
	locale: "ru",
} as const;

function validateIdentity(identity: VerifiedIdentity): void {
	if (!/^[a-z][a-z0-9_-]{1,31}$/.test(identity.provider)) {
		throw new Error("invalid_identity_provider");
	}

	if (
		typeof identity.subject !== "string" ||
		identity.subject.length === 0 ||
		identity.subject.length > 255
	) {
		throw new Error("invalid_identity_subject");
	}
}

async function findPlayerId(
	db: D1Database,
	identity: VerifiedIdentity,
): Promise<string | null> {
	const row = await db
		.prepare(
			"SELECT player_id FROM identities WHERE provider = ? AND provider_subject = ?",
		)
		.bind(identity.provider, identity.subject)
		.first<IdentityRow>();

	return row?.player_id ?? null;
}

/**
 * Creates the first Dead Heat player account for an already verified identity,
 * or returns the existing account. Never call this with client-supplied identity
 * data before the relevant provider token/signature has been verified server-side.
 */
export async function getOrCreatePlayerForVerifiedIdentity(
	db: D1Database,
	identity: VerifiedIdentity,
): Promise<PlayerAccountResult> {
	validateIdentity(identity);

	const existingPlayerId = await findPlayerId(db, identity);
	if (existingPlayerId) {
		return { playerId: existingPlayerId, created: false };
	}

	const playerId = crypto.randomUUID();
	const identityId = crypto.randomUUID();
	const now = Date.now();

	try {
		await db.batch([
			db
				.prepare(
					"INSERT INTO players (player_id, status, schema_version, created_at, updated_at) VALUES (?, 'active', 1, ?, ?)",
				)
				.bind(playerId, now, now),
			db
				.prepare(
					"INSERT INTO identities (identity_id, player_id, provider, provider_subject, linked_at, last_authenticated_at) VALUES (?, ?, ?, ?, ?, ?)",
				)
				.bind(identityId, playerId, identity.provider, identity.subject, now, now),
			db
				.prepare(
					"INSERT INTO player_profiles (player_id, display_name, zombie_name, locale, cosmetics_json, settings_json, revision, updated_at) VALUES (?, ?, ?, ?, '{}', '{}', 1, ?)",
				)
				.bind(
					playerId,
					DEFAULT_PROFILE.displayName,
					DEFAULT_PROFILE.zombieName,
					DEFAULT_PROFILE.locale,
					now,
				),
			db
				.prepare(
					"INSERT INTO player_progress (player_id, updated_at) VALUES (?, ?)",
				)
				.bind(playerId, now),
			db
				.prepare("INSERT INTO wallets (player_id, updated_at) VALUES (?, ?)")
				.bind(playerId, now),
		]);

		return { playerId, created: true };
	} catch (error) {
		// If another request created this identity first, return its account.
		// The failed D1 batch is transactional, so the losing player rows roll back.
		const racedPlayerId = await findPlayerId(db, identity);
		if (racedPlayerId) {
			return { playerId: racedPlayerId, created: false };
		}

		throw error;
	}
}
