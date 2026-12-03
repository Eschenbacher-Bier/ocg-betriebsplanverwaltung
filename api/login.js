// OCG Betriebsplanverwaltung
// Version 0.2.1 TEST
// Datei: api/login.js
// Benutzeranmeldung mit Fehlerdiagnose

const {
    authenticate,
    createSession,
    setSessionCookie
} = require("../lib/auth");

module.exports = async function handler(req, res) {

    res.setHeader("Cache-Control", "no-store");

    // ========================================
    // ANFRAGEMETHODE PRUEFEN
    // ========================================

    if (req.method !== "POST") {
        res.setHeader("Allow", "POST");

        return res.status(405).json({
            success: false,
            error: "Methode nicht erlaubt."
        });
    }

    // ========================================
    // HERKUNFT PRUEFEN
    // ========================================

    const origin = req.headers.origin;
    const host = req.headers.host;

    if (!host || origin !== `https://${host}`) {
        return res.status(403).json({
            success: false,
            error: "Anfrage nicht erlaubt."
        });
    }

    // ========================================
    // FEHLERDIAGNOSE
    // ========================================

    let schritt = "Initialisierung";

    // ========================================
    // ANMELDUNG
    // ========================================

    try {

        schritt = "Anfrageformat pruefen";

        const contentType = req.headers["content-type"] || "";

        if (contentType.split(";")[0].trim() !== "application/json") {
            return res.status(415).json({
                success: false,
                error: "Ungueltiges Anfrageformat."
            });
        }

        schritt = "Anfragedaten verarbeiten";

        let body = req.body;

        if (typeof body === "string") {
            try {
                body = JSON.parse(body);
            } catch {
                return res.status(400).json({
                    success: false,
                    error: "Ungueltige Anfrage."
                });
            }
        }

        if (!body || typeof body !== "object") {
            return res.status(400).json({
                success: false,
                error: "Ungueltige Anfrage."
            });
        }

        const { username, password } = body;

        if (
            typeof username !== "string" ||
            typeof password !== "string" ||
            !username.trim() ||
            !password ||
            username.length > 64 ||
            password.length > 256
        ) {
            return res.status(400).json({
                success: false,
                error: "Bitte Benutzername und Passwort eingeben."
            });
        }

        // ========================================
        // UMGEBUNGSVARIABLEN PRUEFEN
        // ========================================

        schritt = "Umgebungsvariablen pruefen";

        console.info("OCG: Login-Konfiguration", {
            adminHashVorhanden:
                Boolean(process.env.ADMIN_PASSWORD_HASH),

            viewerHashVorhanden:
                Boolean(process.env.VIEWER_PASSWORD_HASH),

            sessionSecretVorhanden:
                Boolean(process.env.SESSION_SECRET),

            sessionSecretMindestlaenge:
                (process.env.SESSION_SECRET || "").length >= 32
        });

        // ========================================
        // ZUGANGSDATEN PRUEFEN
        // ========================================

        schritt = "Passwortpruefung";

        console.info("OCG: Passwortpruefung gestartet.");

        const user = await authenticate(
            username,
            password
        );

        if (!user) {

            console.info("OCG: Zugangsdaten abgelehnt.");

            return res.status(401).json({
                success: false,
                error: "Benutzername oder Passwort falsch."
            });
        }

        console.info("OCG: Passwortpruefung erfolgreich.");

        // ========================================
        // SITZUNG ERSTELLEN
        // ========================================

        schritt = "Sitzung erstellen";

        const token = createSession(user);

        console.info("OCG: Sitzung erstellt.");

        // ========================================
        // SESSION-COOKIE SETZEN
        // ========================================

        schritt = "Session-Cookie setzen";

        setSessionCookie(res, token);

        console.info("OCG: Session-Cookie gesetzt.");

        // ========================================
        // ERFOLGREICHE ANMELDUNG
        // ========================================

        schritt = "Anmeldeantwort senden";

        return res.status(200).json({
            success: true,
            username: user.username,
            role: user.role
        });

    } catch (error) {

        console.error("OCG: Interner Anmeldefehler.", {
            schritt: schritt,
            fehlertyp: error instanceof TypeError
                ? "TypeError"
                : error instanceof RangeError
                    ? "RangeError"
                    : "Error"
        });

        return res.status(500).json({
            success: false,
            error: "Anmeldung derzeit nicht moeglich."
        });
    }
};
