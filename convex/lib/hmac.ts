const encoder = new TextEncoder();

function toHex(buffer: ArrayBuffer): string {
    return Array.from(new Uint8Array(buffer))
        .map((b) => b.toString(16).padStart(2, "0"))
        .join("");
}

function timingSafeEqual(a: string, b: string): boolean {
    if (a.length !== b.length) return false;
    let diff = 0;
    for (let i = 0; i < a.length; i++) {
        diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
    }
    return diff === 0;
}

/**
 * Computes HMAC-SHA256 over `${timestamp}.${payload}` so signatures are bound to
 * both request body and timestamp, preventing replay attacks.
 */
export async function signPayload(
    secret: string,
    timestamp: string,
    payload: string,
): Promise<string> {
    const key = await crypto.subtle.importKey(
        "raw",
        encoder.encode(secret),
        { name: "HMAC", hash: "SHA-256" },
        false,
        ["sign"],
    );
    const sig = await crypto.subtle.sign(
        "HMAC",
        key,
        encoder.encode(`${timestamp}.${payload}`),
    );
    return `sha256=${toHex(sig)}`;
}

export async function verifySignature(
    secret: string,
    timestamp: string | null,
    signature: string | null,
    payload: string,
    maxSkewSeconds = 300,
): Promise<boolean> {
    if (!secret || !timestamp || !signature) return false;

    const tsNum = Number(timestamp);
    if (!Number.isFinite(tsNum)) return false;

    const nowSeconds = Math.floor(Date.now() / 1000);
    if (Math.abs(nowSeconds - tsNum) > maxSkewSeconds) {
        return false;
    }

    const expected = await signPayload(secret, timestamp, payload);
    return timingSafeEqual(expected, signature);
}
