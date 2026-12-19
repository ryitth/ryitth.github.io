const MAX_INIT_DATA_LENGTH = 8192;
const DEFAULT_MAX_AGE_SECONDS = 15 * 60;
const DEFAULT_FUTURE_TOLERANCE_SECONDS = 30;
const encoder = new TextEncoder();

export type TelegramVerifiedIdentity = {
	provider: "telegram";
	subject: string;
};

export type TelegramVerifierOptions = {
	now?: () => number;
	maxAgeSeconds?: number;
	futureToleranceSeconds?: number;
};

function isRecord(value: unknown): value is Record<string, unknown> {
	return typeof value === "object" && value !== null && !Array.isArray(value);
}

function bytesToHex(bytes: Uint8Array): string {
	return Array.from(bytes, (byte) => byte.toString(16).padStart(2, "0")).join("");
}

function hexToBytes(value: string): Uint8Array {
	const bytes = new Uint8Array(value.length / 2);
	for (let index = 0; index < bytes.length; index += 1) {
		const pair = value.slice(index * 2, index * 2 + 2);
		bytes[index] = Number.parseInt(pair, 16);
	}
	return bytes;
}

function constantTimeEqual(left: Uint8Array, right: Uint8Array): boolean {
	if (left.length !== right.length) {
		return false;
	}

	let difference = 0;
	for (let index = 0; index < left.length; index += 1) {
		difference |= (left[index] ?? 0) ^ (right[index] ?? 0);
	}
	return difference === 0;
}

async function hmacSha256(keyBytes: Uint8Array, message: string): Promise<Uint8Array> {
	const key = await crypto.subtle.importKey(
		"raw",
		keyBytes,
		{ name: "HMAC", hash: "SHA-256" },
		false,
		["sign"],
	);
	const signature = await crypto.subtle.sign("HMAC", key, encoder.encode(message));
	return new Uint8Array(signature);
}

/**
 * Validates the original Telegram Mini App initData string using the bot-token
 * HMAC-SHA256 procedure. Never pass initDataUnsafe or reconstructed client data.
 */
export async function verifyTelegramInitData(
	rawInitData: string,
	botToken: string,
	options: TelegramVerifierOptions = {},
): Promise<TelegramVerifiedIdentity> {
	if (
		typeof rawInitData !== "string" ||
		rawInitData.length === 0 ||
		rawInitData.length > MAX_INIT_DATA_LENGTH ||
		typeof botToken !== "string" ||
		botToken.length === 0
	) {
		throw new Error("invalid_telegram_init_data");
	}

	const maxAgeSeconds = options.maxAgeSeconds ?? DEFAULT_MAX_AGE_SECONDS;
	const futureToleranceSeconds =
		options.futureToleranceSeconds ?? DEFAULT_FUTURE_TOLERANCE_SECONDS;
	if (
		!Number.isSafeInteger(maxAgeSeconds) ||
		maxAgeSeconds <= 0 ||
		maxAgeSeconds > 24 * 60 * 60 ||
		!Number.isSafeInteger(futureToleranceSeconds) ||
		futureToleranceSeconds < 0
	) {
		throw new Error("invalid_telegram_verifier_config");
	}

	const params = new URLSearchParams(rawInitData);
	const values = new Map<string, string>();
	for (const [key, value] of params.entries()) {
		if (values.has(key)) {
			throw new Error("invalid_telegram_init_data");
		}
		values.set(key, value);
	}

	const receivedHash = values.get("hash");
	if (typeof receivedHash !== "string" || !/^[a-f0-9]{64}$/i.test(receivedHash)) {
		throw new Error("invalid_telegram_init_data");
	}

	const dataCheckString = Array.from(values.entries())
		.filter(([key]) => key !== "hash")
		.sort(([left], [right]) => (left < right ? -1 : left > right ? 1 : 0))
		.map(([key, value]) => key + "=" + value)
		.join("\n");

	const secretKey = await hmacSha256(encoder.encode("WebAppData"), botToken);
	const calculatedHash = await hmacSha256(secretKey, dataCheckString);
	if (!constantTimeEqual(calculatedHash, hexToBytes(receivedHash))) {
		throw new Error("invalid_telegram_init_data");
	}

	const authDateText = values.get("auth_date");
	if (typeof authDateText !== "string" || !/^\d+$/.test(authDateText)) {
		throw new Error("invalid_telegram_init_data");
	}

	const authDate = Number(authDateText);
	const nowSeconds = Math.floor((options.now ?? Date.now)() / 1000);
	if (
		!Number.isSafeInteger(authDate) ||
		authDate <= 0 ||
		authDate > nowSeconds + futureToleranceSeconds ||
		nowSeconds - authDate > maxAgeSeconds
	) {
		throw new Error("invalid_telegram_init_data");
	}

	const userText = values.get("user");
	if (typeof userText !== "string") {
		throw new Error("invalid_telegram_init_data");
	}

	let user: unknown;
	try {
		user = JSON.parse(userText);
	} catch {
		throw new Error("invalid_telegram_init_data");
	}

	if (
		!isRecord(user) ||
		typeof user.id !== "number" ||
		!Number.isSafeInteger(user.id) ||
		user.id <= 0
	) {
		throw new Error("invalid_telegram_init_data");
	}

	return {
		provider: "telegram",
		subject: String(user.id),
	};
}
