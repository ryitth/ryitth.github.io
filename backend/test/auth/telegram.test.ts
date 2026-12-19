import { expect, it } from "vite-plus/test";
import { verifyTelegramInitData } from "../../src/auth/telegram";

const BOT_TOKEN = "5768337691:AAH5YkoiEuPk8-FZa32hStHTqXiLPtAEhx8";
const SAMPLE_AUTH_DATE = 1_662_771_648;
const SAMPLE_NOW = () => (SAMPLE_AUTH_DATE + 60) * 1000;
const SAMPLE_INIT_DATA =
	"query_id=AAHdF6IQAAAAAN0XohDhrOrc" +
	"&user=%7B%22id%22%3A279058397%2C%22first_name%22%3A%22Vladislav%22%2C%22last_name%22%3A%22Kibenko%22%2C%22username%22%3A%22vdkfrost%22%2C%22language_code%22%3A%22ru%22%2C%22is_premium%22%3Atrue%7D" +
	"&auth_date=1662771648" +
	"&hash=c501b71e775f74ce10e377dea85a7ea24ecd640b223ea86dfe453e0eaed2e2b2";

it("accepts Telegram's documented HMAC test vector and extracts only the signed user ID", async () => {
	const identity = await verifyTelegramInitData(SAMPLE_INIT_DATA, BOT_TOKEN, {
		now: () => (SAMPLE_AUTH_DATE + 60) * 1000,
	});

	expect(identity).toEqual({
		provider: "telegram",
		subject: "279058397",
	});
});

it("rejects a changed parameter and a different bot token", async () => {
	const changedUser = SAMPLE_INIT_DATA.replace("%22id%22%3A279058397", "%22id%22%3A279058398");

	await expect(
		verifyTelegramInitData(changedUser, BOT_TOKEN, {
			now: () => (SAMPLE_AUTH_DATE + 60) * 1000,
		}),
	).rejects.toThrow("invalid_telegram_init_data");

	await expect(
		verifyTelegramInitData(SAMPLE_INIT_DATA, "another-test-bot-token", {
			now: () => (SAMPLE_AUTH_DATE + 60) * 1000,
		}),
	).rejects.toThrow("invalid_telegram_init_data");
});

it("rejects expired and future-dated init data", async () => {
	await expect(
		verifyTelegramInitData(SAMPLE_INIT_DATA, BOT_TOKEN, {
			now: () => (SAMPLE_AUTH_DATE + 86_401) * 1000,
		}),
	).rejects.toThrow("invalid_telegram_init_data");

	await expect(
		verifyTelegramInitData(SAMPLE_INIT_DATA, BOT_TOKEN, {
			now: () => (SAMPLE_AUTH_DATE - 60) * 1000,
		}),
	).rejects.toThrow("invalid_telegram_init_data");
});

it("rejects duplicate parameters, missing fields, and oversized input", async () => {
	await expect(
		verifyTelegramInitData(SAMPLE_INIT_DATA + "&user=forged", BOT_TOKEN, {
			now: SAMPLE_NOW,
		}),
	).rejects.toThrow("invalid_telegram_init_data");
	await expect(
		verifyTelegramInitData("auth_date=1662771648&user=%7B%7D", BOT_TOKEN, {
			now: SAMPLE_NOW,
		}),
	).rejects.toThrow("invalid_telegram_init_data");
	await expect(
		verifyTelegramInitData("x".repeat(8193), BOT_TOKEN, { now: SAMPLE_NOW }),
	).rejects.toThrow("invalid_telegram_init_data");
});

it("requires a valid numeric Telegram user ID in the signed user object", async () => {
	const malformedUser = "query_id=x&user=%7B%22id%22%3A%22not-a-number%22%7D";
	const secretKey = await crypto.subtle.importKey(
		"raw",
		new TextEncoder().encode("WebAppData"),
		{ name: "HMAC", hash: "SHA-256" },
		false,
		["sign"],
	);
	const botSecret = await crypto.subtle.sign(
		"HMAC",
		secretKey,
		new TextEncoder().encode(BOT_TOKEN),
	);
	const signingKey = await crypto.subtle.importKey(
		"raw",
		botSecret,
		{ name: "HMAC", hash: "SHA-256" },
		false,
		["sign"],
	);
	const parsedMalformedUser = new URLSearchParams(malformedUser);
	const dataCheckString =
		"auth_date=" +
		SAMPLE_AUTH_DATE +
		"\nquery_id=x\nuser=" +
		(parsedMalformedUser.get("user") ?? "");
	const hash = await crypto.subtle.sign(
		"HMAC",
		signingKey,
		new TextEncoder().encode(dataCheckString),
	);
	const hashHex = Array.from(new Uint8Array(hash), (byte) =>
		byte.toString(16).padStart(2, "0"),
	).join("");
	const signedMalformedUser =
		malformedUser + "&auth_date=" + SAMPLE_AUTH_DATE + "&hash=" + hashHex;

	await expect(
		verifyTelegramInitData(signedMalformedUser, BOT_TOKEN, {
			now: () => (SAMPLE_AUTH_DATE + 60) * 1000,
		}),
	).rejects.toThrow("invalid_telegram_init_data");
});
