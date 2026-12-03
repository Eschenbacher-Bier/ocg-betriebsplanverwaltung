// OCG Betriebsplanverwaltung
// Version 0.2.0 TEST
// Datei: lib/auth.js
// Zentrale Authentifizierung und Rechtepruefung

const crypto = require("node:crypto");
const { promisify } = require("node:util");

const pbkdf2Async = promisify(crypto.pbkdf2);

const COOKIE_NAME = "__Host-ocg_session";
const SESSION_DURATION = 8 * 60 * 60;


// ========================================
// PASSWORTPRUEFUNG
// ========================================

async function verifyPassword(password, storedHash) {
    if (
        typeof password !== "string" ||
        password.length > 256 ||
        typeof storedHash !== "string"
    ) {
        return false;
    }

    const parts = storedHash.split(":");

    if (
        parts.length !== 4 ||
        parts[0] !== "pbkdf2-sha256" ||
        parts[1] !== "600000"
    ) {
        return false;
    }

    const iterations = Number(parts[1]);
    const salt = Buffer.from(parts[2], "base64");
    const expectedHash = Buffer.from(parts[3], "base64");

    if (salt.length !== 32 || expectedHash.length !== 32) {
        return false;
    }

    const calculatedHash = await pbkdf2Async(
        password,
        salt,
        iterations,
        32,
        "sha256"
    );

    return crypto.timingSafeEqual(
        calculatedHash,
        expectedHash
    );
}


// ========================================
// BENUTZERANMELDUNG
// ========================================

async function authenticate(username, password) {
    if (
        typeof username !== "string" ||
        typeof password !== "string" ||
        username.length > 64 ||
        password.length > 256
    ) {
        return null;
    }

    const normalizedUsername = username
        .trim()
        .toLowerCase();

    let storedHash;
    let role;

    if (normalizedUsername === "admin") {
        storedHash = process.env.ADMIN_PASSWORD_HASH;
        role = "admin";

    } else if (normalizedUsername === "betrachter") {
        storedHash = process.env.VIEWER_PASSWORD_HASH;
        role = "viewer";

    } else {
        // Vergleich auch bei unbekanntem Benutzer
        await verifyPassword(
            password,
            process.env.ADMIN_PASSWORD_HASH
        );

        return null;
    }

    const valid = await verifyPassword(
        password,
        storedHash
    );

    if (!valid) {
        return null;
    }

    return {
        username: normalizedUsername,
        role: role
    };
}


// ========================================
// SITZUNGSSCHLUESSEL
// ========================================

function getSessionSecret() {
    const secret = process.env.SESSION_SECRET;

    if (!secret || secret.length < 32) {
        throw new Error(
            "SESSION_SECRET fehlt oder ist zu kurz."
        );
    }

    return secret;
}


// ========================================
// SITZUNG ERSTELLEN
// ========================================

function createSession(user) {
    const now = Math.floor(Date.now() / 1000);

    const payload = {
        username: user.username,
        role: user.role,
        iat: now,
        exp: now + SESSION_DURATION,
        nonce: crypto.randomBytes(16).toString("hex")
    };

    const encodedPayload = Buffer
        .from(JSON.stringify(payload))
        .toString("base64url");

    const signature = crypto
        .createHmac("sha256", getSessionSecret())
        .update(encodedPayload)
        .digest("base64url");

    return `${encodedPayload}.${signature}`;
}


// ========================================
// SITZUNG PRUEFEN
// ========================================

function verifySession(token) {
    try {
        if (
            typeof token !== "string" ||
            token.length > 2048
        ) {
            return null;
        }

        const parts = token.split(".");

        if (parts.length !== 2) {
            return null;
        }

        const [encodedPayload, signature] = parts;

        const expectedSignature = crypto
            .createHmac("sha256", getSessionSecret())
            .update(encodedPayload)
            .digest();

        const suppliedSignature = Buffer.from(
            signature,
            "base64url"
        );

        if (
            suppliedSignature.length !==
            expectedSignature.length
        ) {
            return null;
        }

        if (
            !crypto.timingSafeEqual(
                suppliedSignature,
                expectedSignature
            )
        ) {
            return null;
        }

        const payload = JSON.parse(
            Buffer.from(
                encodedPayload,
                "base64url"
            ).toString("utf8")
        );

        const now = Math.floor(Date.now() / 1000);

        if (
            !Number.isInteger(payload.exp) ||
            !Number.isInteger(payload.iat) ||
            payload.exp <= now ||
            payload.iat > now ||
            payload.exp - payload.iat !== SESSION_DURATION
        ) {
            return null;
        }

        const validUser =
            (
                payload.username === "admin" &&
                payload.role === "admin"
            ) ||
            (
                payload.username === "betrachter" &&
                payload.role === "viewer"
            );

        if (!validUser) {
            return null;
        }

        return {
            username: payload.username,
            role: payload.role,
            expiresAt: payload.exp
        };

    } catch {
        return null;
    }
}


// ========================================
// COOKIE AUSLESEN
// ========================================

function getSessionToken(req) {
    const cookies = req.headers.cookie || "";

    const cookie = cookies
        .split(";")
        .map(entry => entry.trim())
        .find(entry =>
            entry.startsWith(`${COOKIE_NAME}=`)
        );

    if (!cookie) {
        return null;
    }

    return cookie.substring(COOKIE_NAME.length + 1);
}


// ========================================
// COOKIE SETZEN
// ========================================

function setSessionCookie(res, token) {
    res.setHeader(
        "Set-Cookie",
        `${COOKIE_NAME}=${token}; ` +
        `Path=/; ` +
        `HttpOnly; ` +
        `Secure; ` +
        `SameSite=Strict; ` +
        `Max-Age=${SESSION_DURATION}`
    );
}


// ========================================
// COOKIE LOESCHEN
// ========================================

function clearSessionCookie(res) {
    res.setHeader(
        "Set-Cookie",
        `${COOKIE_NAME}=; ` +
        `Path=/; ` +
        `HttpOnly; ` +
        `Secure; ` +
        `SameSite=Strict; ` +
        `Max-Age=0`
    );
}


// ========================================
// AKTUELLEN BENUTZER ERMITTELN
// ========================================

function getCurrentUser(req) {
    const token = getSessionToken(req);

    return verifySession(token);
}


// ========================================
// ANMELDUNG VORAUSSETZEN
// ========================================

function requireAuth(req, res) {
    res.setHeader("Cache-Control", "no-store");

    const user = getCurrentUser(req);

    if (!user) {
        res.status(401).json({
            success: false,
            error: "Anmeldung erforderlich."
        });

        return null;
    }

    return user;
}


// ========================================
// ADMINRECHTE VORAUSSETZEN
// ========================================

function requireAdmin(req, res) {
    const user = requireAuth(req, res);

    if (!user) {
        return null;
    }

    if (user.role !== "admin") {
        res.status(403).json({
            success: false,
            error: "Keine Bearbeitungsberechtigung."
        });

        return null;
    }

    return user;
}


// ========================================
// FUNKTIONEN BEREITSTELLEN
// ========================================

module.exports = {
    authenticate,
    createSession,
    verifySession,
    setSessionCookie,
    clearSessionCookie,
    getCurrentUser,
    requireAuth,
    requireAdmin
};
