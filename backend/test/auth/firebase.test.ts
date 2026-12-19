import { generateKeyPair, SignJWT } from "jose";
import { expect, it } from "vite-plus/test";
import {
	createFirebaseSigningKeyResolver,
	verifyFirebaseIdToken,
} from "../../src/auth/firebase";

const PROJECT_ID = "dead-heat-test-project";
const KEY_ID = "dead-heat-test-key";
const NOW = 1_800_000_000_000;
const NOW_SECONDS = Math.floor(NOW / 1000);
const EMPTY_CERTIFICATE_RESPONSE_FETCHER: typeof fetch = async () =>
	new Response(JSON.stringify({}), {
		headers: { "Cache-Control": "public, max-age=60" },
	});
const keyPairPromise = generateKeyPair("RS256", { modulusLength: 2048 });

type TokenOptions = {
	audience?: string;
	issuer?: string;
	subject?: string;
	issuedAt?: number;
	expiresAt?: number;
	authTime?: number | null;
	kid?: string;
};

async function makeToken(options: TokenOptions = {}): Promise<string> {
	const claims =
		options.authTime === null
			? {}
			: { auth_time: options.authTime ?? NOW_SECONDS - 120 };
	const { privateKey } = await keyPairPromise;

	return new SignJWT(claims)
		.setProtectedHeader({ alg: "RS256", kid: options.kid ?? KEY_ID })
		.setIssuer(options.issuer ?? "https://securetoken.google.com/" + PROJECT_ID)
		.setAudience(options.audience ?? PROJECT_ID)
		.setSubject(options.subject ?? "firebase-test-uid")
		.setIssuedAt(options.issuedAt ?? NOW_SECONDS - 60)
		.setExpirationTime(options.expiresAt ?? NOW_SECONDS + 3600)
		.sign(privateKey);
}

async function verify(token: string, projectId = PROJECT_ID) {
	return verifyFirebaseIdToken(token, projectId, {
		now: () => NOW,
		resolveSigningKey: async (kid) => {
			if (kid !== KEY_ID) {
				throw new Error("test_signing_key_not_found");
			}
			return (await keyPairPromise).publicKey;
		},
	});
}

it("accepts a correctly signed Firebase ID token and returns its verified UID", async () => {
	const identity = await verify(await makeToken());

	expect(identity).toEqual({
		provider: "firebase",
		subject: "firebase-test-uid",
	});
});

it("rejects a token issued for another Firebase project", async () => {
	await expect(verify(await makeToken({ audience: "another-project" }))).rejects.toThrow();
	await expect(
		verify(
			await makeToken({
				issuer: "https://securetoken.google.com/another-project",
			}),
		),
	).rejects.toThrow();
});

it("rejects expired tokens and future issued-at claims", async () => {
	await expect(verify(await makeToken({ expiresAt: NOW_SECONDS - 1 }))).rejects.toThrow();
	await expect(verify(await makeToken({ issuedAt: NOW_SECONDS + 60 }))).rejects.toThrow();
});

it("requires auth_time and a non-empty UID", async () => {
	await expect(verify(await makeToken({ authTime: null }))).rejects.toThrow();
	await expect(verify(await makeToken({ subject: "" }))).rejects.toThrow();
});

it("rejects a modified signature and a missing signing key ID", async () => {
	const validToken = await makeToken();
	const parts = validToken.split(".");
	const signature = parts[2] ?? "";
	const replacement = signature.startsWith("A") ? "B" : "A";
	parts[2] = replacement + signature.slice(1);

	await expect(verify(parts.join("."))).rejects.toThrow();
	await expect(verify(await makeToken({ kid: "" }))).rejects.toThrow();
});

it("uses the Google certificate cache lifetime and imports only the requested key", async () => {
	const certificate = [
		"-----BEGIN CERTIFICATE-----",
		"MIIDHTCCAgWgAwIBAgIJAOBUKWdekOLLMA0GCSqGSIb3DQEBBQUAMDExLzAtBgNV",
		"BAMMJnNlY3VyZXRva2VuLnN5c3RlbS5nc2VydmljZWFjY291bnQuY29tMB4XDTI2",
		"MDUwNDE3NDcyN1oXDTI3MDUwNDE3NDcyN1owMTEvMC0GA1UEAwwmc2VjdXJldG9r",
		"ZW4uc3lzdGVtLmdzZXJ2aWNlYWNjb3VudC5jb20wggEiMA0GCSqGSIb3DQEBAQUA",
		"A4IBDwAwggEKAoIBAQDsTTVcwu+zIgditu6L+jPxmIJjxCCpC5tiArtNpHCMZjAt",
		"hIcaUW3QT9lbYM8MLxqsaS8bDBBxikoGpdJzasIABXxaIWwG1lGQVIs7UtOdJvQl",
		"1RdLX0XXf6wdxwfC4efi5wiLnTkvjHc4qA6rigwSNKsFuwNU9iVwIDdkjEWfRImj",
		"BwCXMwlTck9yEvT03R5mQ97+GvL8EWEH0I4jqgR5NOEvXMBEf4TRLgyaua1GWXhu",
		"lZ07CU5JOa4mLLbp9U6h12y4GFZ50+ed8WXWUm7pC7Uat0nXC6cN56esJDn21U3c",
		"DqwJVl15pup/PwLZs/+zmWofQi+wsi1UVg17S1VnAgMBAAGjODA2MAwGA1UdEwEB",
		"/wQCMAAwDgYDVR0PAQH/BAQDAgeAMBYGA1UdJQEB/wQMMAoGCCsGAQUFBwMCMA0G",
		"CSqGSIb3DQEBBQUAA4IBAQCx2J3AH3TBtGy99Rn1yqS6TNTEL4t5GSM3HCv0gm9b",
		"DL9OXTHWxwFLHuXHXMaAhJdF9/x8BH8F+QehEeBG7qJNpocvyOekl71SInVQGcmL",
		"hwDJ8YXCDUqXLYhcrSr18IOFCq4yX9lxHtISaOpTncgS9xnG9nDNpVmTJX+eAxiF",
		"VTAjLDmzutNIZ+IqEwA4aHYjXxie+sZSIjxDKsF+S6QL6fmGvQabX/w68ZdPtvhA",
		"jIGMAF3D3KNWAkFMsw0rpXkWnb+auvmq17onuOH3nkWvR6ocIn8ofBVrXOA3FZ0d",
		"+3reNfFzsxQO5F1q/omny5cOfc4GAfYWsQ9e8YImP31c",
		"-----END CERTIFICATE-----",
	].join("\n");
	let currentTime = NOW;
	let fetchCalls = 0;
	const fetcher: typeof fetch = async () => {
		fetchCalls += 1;
		return new Response(
			JSON.stringify({
				"81805e76fd5fa2fd91c2bb39e4b7ef05469bddce": certificate,
			}),
			{
				headers: {
					"Cache-Control": "public, max-age=60",
					"Content-Type": "application/json",
				},
			},
		);
	};
	const resolveKey = createFirebaseSigningKeyResolver(fetcher, () => currentTime);

	const firstKey = await resolveKey("81805e76fd5fa2fd91c2bb39e4b7ef05469bddce");
	const cachedKey = await resolveKey("81805e76fd5fa2fd91c2bb39e4b7ef05469bddce");
	expect(firstKey.algorithm.name).toBe("RSASSA-PKCS1-v1_5");
	expect(cachedKey).toBe(firstKey);
	expect(fetchCalls).toBe(1);

	currentTime += 60_001;
	await resolveKey("81805e76fd5fa2fd91c2bb39e4b7ef05469bddce");
	expect(fetchCalls).toBe(2);
	await expect(resolveKey("unrecognized-kid")).rejects.toThrow(
		"firebase_signing_key_not_found",
	);
});

it("rejects a Google certificate response that contains no valid certificates", async () => {
	const resolveKey = createFirebaseSigningKeyResolver(
		EMPTY_CERTIFICATE_RESPONSE_FETCHER,
		() => NOW,
	);

	await expect(resolveKey("unknown-kid")).rejects.toThrow("firebase_signing_keys_invalid");
});
