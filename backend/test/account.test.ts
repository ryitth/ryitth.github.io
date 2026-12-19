import { env } from "cloudflare:workers";
import { expect, it } from "vite-plus/test";
import { getOrCreatePlayerForVerifiedIdentity } from "../src/account";

async function playerCount(): Promise<number> {
	const row = await env.DB.prepare("SELECT COUNT(*) AS count FROM players").first<{
		count: number;
	}>();

	return row?.count ?? 0;
}

it("creates a player and initializes the shared account records", async () => {
	const before = await playerCount();
	const identity = { provider: "firebase", subject: "new-firebase-subject" };

	const result = await getOrCreatePlayerForVerifiedIdentity(env.DB, identity);

	expect(result.created).toBe(true);
	expect(result.playerId).toMatch(
		/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i,
	);
	expect(await playerCount()).toBe(before + 1);

	const [player, linkedIdentity, profile, progress, wallet] = await Promise.all([
		env.DB.prepare("SELECT status FROM players WHERE player_id = ?")
			.bind(result.playerId)
			.first<{ status: string }>(),
		env.DB.prepare(
			"SELECT provider, provider_subject FROM identities WHERE player_id = ?",
		)
			.bind(result.playerId)
			.first<{ provider: string; provider_subject: string }>(),
		env.DB.prepare(
			"SELECT display_name, zombie_name, locale FROM player_profiles WHERE player_id = ?",
		)
			.bind(result.playerId)
			.first<{ display_name: string; zombie_name: string; locale: string }>(),
		env.DB.prepare("SELECT xp, races, wins FROM player_progress WHERE player_id = ?")
			.bind(result.playerId)
			.first<{ xp: number; races: number; wins: number }>(),
		env.DB.prepare(
			"SELECT gold_balance, crystals_balance FROM wallets WHERE player_id = ?",
		)
			.bind(result.playerId)
			.first<{ gold_balance: number; crystals_balance: number }>(),
	]);

	expect(player?.status).toBe("active");
	expect(linkedIdentity).toEqual({
		provider: "firebase",
		provider_subject: "new-firebase-subject",
	});
	expect(profile).toEqual({
		display_name: "Игрок",
		zombie_name: "BOBBY",
		locale: "ru",
	});
	expect(progress).toEqual({ xp: 0, races: 0, wins: 0 });
	expect(wallet).toEqual({ gold_balance: 0, crystals_balance: 0 });
});

it("returns the same player on repeat and never resets an existing wallet", async () => {
	const identity = { provider: "telegram", subject: "telegram-user-123" };
	const first = await getOrCreatePlayerForVerifiedIdentity(env.DB, identity);

	await env.DB.prepare(
		"UPDATE wallets SET gold_balance = 321 WHERE player_id = ?",
	)
		.bind(first.playerId)
		.run();

	const second = await getOrCreatePlayerForVerifiedIdentity(env.DB, identity);
	const wallet = await env.DB.prepare(
		"SELECT gold_balance FROM wallets WHERE player_id = ?",
	)
		.bind(first.playerId)
		.first<{ gold_balance: number }>();

	expect(first.created).toBe(true);
	expect(second).toEqual({ playerId: first.playerId, created: false });
	expect(wallet?.gold_balance).toBe(321);
});

it("handles simultaneous first logins for the same verified identity", async () => {
	const identity = { provider: "telegram", subject: "telegram-race-user-456" };
	const [first, second] = await Promise.all([
		getOrCreatePlayerForVerifiedIdentity(env.DB, identity),
		getOrCreatePlayerForVerifiedIdentity(env.DB, identity),
	]);

	expect(first.playerId).toBe(second.playerId);
	expect([first.created, second.created].filter(Boolean)).toHaveLength(1);
	const count = await env.DB.prepare(
		"SELECT COUNT(*) AS count FROM identities WHERE provider = ? AND provider_subject = ?",
	)
		.bind(identity.provider, identity.subject)
		.first<{ count: number }>();
	expect(count?.count).toBe(1);
});

it("rejects malformed or unverified identity formats before creating records", async () => {
	const before = await playerCount();

	await expect(
		getOrCreatePlayerForVerifiedIdentity(env.DB, {
			provider: "Telegram",
			subject: "not-normalized",
		}),
	).rejects.toThrow("invalid_identity_provider");
	await expect(
		getOrCreatePlayerForVerifiedIdentity(env.DB, { provider: "telegram", subject: "" }),
	).rejects.toThrow("invalid_identity_subject");

	expect(await playerCount()).toBe(before);
});
