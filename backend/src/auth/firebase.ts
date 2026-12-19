import { importX509, jwtVerify } from "jose";
import type { JWTVerifyGetKey } from "jose";

const FIREBASE_CERTIFICATES_URL =
	"https://www.googleapis.com/robot/v1/metadata/x509/securetoken@system.gserviceaccount.com";
const MAX_FIREBASE_TOKEN_LENGTH = 16_384;
const DEFAULT_CERTIFICATE_CACHE_SECONDS = 300;

export type FirebaseVerifiedIdentity = {
	provider: "firebase";
	subject: string;
};

export type FirebaseSigningKeyResolver = (kid: string) => Promise<CryptoKey>;

export type FirebaseVerifierOptions = {
	now?: () => number;
	fetcher?: typeof fetch;
	resolveSigningKey?: FirebaseSigningKeyResolver;
};

function isCertificateDocument(value: unknown): value is Record<string, string> {
	return (
		typeof value === "object" &&
		value !== null &&
		!Array.isArray(value) &&
		Object.values(value).every((certificate) => typeof certificate === "string")
	);
}

/**
 * Fetches Google's Firebase signing certificates and caches them according to
 * the response Cache-Control max-age. The certificate is imported only for RS256.
 */
export function createFirebaseSigningKeyResolver(
	fetcher: typeof fetch = fetch,
	now: () => number = Date.now,
): FirebaseSigningKeyResolver {
	let cachedCertificates: Map<string, string> | undefined;
	let cachedKeys = new Map<string, CryptoKey>();
	let cacheExpiresAt = 0;
	let inFlight: Promise<Map<string, string>> | undefined;

	async function loadCertificates(): Promise<Map<string, string>> {
		if (cachedCertificates && now() < cacheExpiresAt) {
			return cachedCertificates;
		}

		if (inFlight) {
			return inFlight;
		}

		const loading = (async () => {
			let response: Response;
			try {
				response = await fetcher(FIREBASE_CERTIFICATES_URL, {
					headers: { Accept: "application/json" },
				});
			} catch {
				throw new Error("firebase_signing_keys_unavailable");
			}

			if (!response.ok) {
				throw new Error("firebase_signing_keys_unavailable");
			}

			let body: unknown;
			try {
				body = await response.json();
			} catch {
				throw new Error("firebase_signing_keys_invalid");
			}

			if (!isCertificateDocument(body)) {
				throw new Error("firebase_signing_keys_invalid");
			}

			const certificates = new Map<string, string>();
			for (const [kid, certificate] of Object.entries(body)) {
				if (
					kid.length > 0 &&
					typeof certificate === "string" &&
					certificate.startsWith("-----BEGIN CERTIFICATE-----")
				) {
					certificates.set(kid, certificate);
				}
			}

			if (certificates.size === 0) {
				throw new Error("firebase_signing_keys_invalid");
			}

			const cacheControl = response.headers.get("Cache-Control") ?? "";
			const maxAgeMatch = /(?:^|,)\s*max-age=(\d+)/i.exec(cacheControl);
			const maxAgeSeconds =
				maxAgeMatch?.[1] === undefined
					? DEFAULT_CERTIFICATE_CACHE_SECONDS
					: Number(maxAgeMatch[1]);

			if (!Number.isSafeInteger(maxAgeSeconds) || maxAgeSeconds < 0) {
				throw new Error("firebase_signing_keys_invalid_cache_control");
			}

			cachedCertificates = certificates;
			cachedKeys = new Map<string, CryptoKey>();
			cacheExpiresAt = now() + maxAgeSeconds * 1000;
			return certificates;
		})();

		inFlight = loading;
		try {
			return await loading;
		} finally {
			if (inFlight === loading) {
				inFlight = undefined;
			}
		}
	}

	return async (kid: string): Promise<CryptoKey> => {
		if (!kid || kid.length > 256) {
			throw new Error("firebase_signing_key_not_found");
		}

		const certificates = await loadCertificates();
		const cachedKey = cachedKeys.get(kid);
		if (cachedKey) {
			return cachedKey;
		}

		const certificate = certificates.get(kid);
		if (!certificate) {
			throw new Error("firebase_signing_key_not_found");
		}

		let key: CryptoKey;
		try {
			key = await importX509(certificate, "RS256");
		} catch {
			throw new Error("firebase_signing_key_invalid");
		}

		cachedKeys.set(kid, key);
		return key;
	};
}

let defaultSigningKeyResolver: FirebaseSigningKeyResolver | undefined;

function getDefaultSigningKeyResolver(): FirebaseSigningKeyResolver {
	defaultSigningKeyResolver ??= createFirebaseSigningKeyResolver();
	return defaultSigningKeyResolver;
}

/**
 * Verifies a Firebase Authentication ID token issued by the client SDK.
 * Firebase custom tokens are not accepted as ID tokens.
 */
export async function verifyFirebaseIdToken(
	idToken: string,
	projectId: string,
	options: FirebaseVerifierOptions = {},
): Promise<FirebaseVerifiedIdentity> {
	if (
		typeof idToken !== "string" ||
		idToken.length === 0 ||
		idToken.length > MAX_FIREBASE_TOKEN_LENGTH ||
		idToken !== idToken.trim() ||
		typeof projectId !== "string" ||
		projectId.length === 0 ||
		projectId.length > 128 ||
		projectId !== projectId.trim()
	) {
		throw new Error("invalid_firebase_token");
	}

	const now = options.now ?? Date.now;
	const nowSeconds = Math.floor(now() / 1000);
	const resolveSigningKey =
		options.resolveSigningKey ??
		(options.fetcher || options.now
			? createFirebaseSigningKeyResolver(options.fetcher ?? fetch, now)
			: getDefaultSigningKeyResolver());

	const getKey: JWTVerifyGetKey = async (protectedHeader) => {
		if (typeof protectedHeader.kid !== "string" || protectedHeader.kid.length === 0) {
			throw new Error("firebase_signing_key_not_found");
		}
		return resolveSigningKey(protectedHeader.kid);
	};

	const { payload } = await jwtVerify(idToken, getKey, {
		algorithms: ["RS256"],
		audience: projectId,
		issuer: "https://securetoken.google.com/" + projectId,
		currentDate: new Date(now()),
	});

	if (
		typeof payload.sub !== "string" ||
		payload.sub.length === 0 ||
		payload.sub.length > 128 ||
		typeof payload.exp !== "number" ||
		!Number.isInteger(payload.exp) ||
		payload.exp <= nowSeconds ||
		typeof payload.iat !== "number" ||
		!Number.isInteger(payload.iat) ||
		payload.iat > nowSeconds ||
		typeof payload.auth_time !== "number" ||
		!Number.isInteger(payload.auth_time) ||
		payload.auth_time > nowSeconds ||
		payload.auth_time > payload.iat
	) {
		throw new Error("invalid_firebase_token");
	}

	return {
		provider: "firebase",
		subject: payload.sub,
	};
}
