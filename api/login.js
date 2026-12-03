// OCG Betriebsplanverwaltung
// Version 0.2.0 TEST
// Datei: api/login.js
// Benutzeranmeldung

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
    // ANMELDUNG
    // ========================================

    try {

        const contentType = req.headers["content-type"] || "";

        if (contentType.split(";")[0].trim() !== "application/json") {
            return res.status(415).json({
                success: false,
                error: "Ungueltiges Anfrageformat."
            });
        }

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

        // Zugangsdaten pruefen

        const user = await authenticate(
            username,
            password
        );

        if (!user) {
            return res.status(401).json({
                success: false,
                error: "Benutzername oder Passwort falsch."
            });
        }

        // Sitzung erstellen

        const token = createSession(user);

        setSessionCookie(res, token);

        // Erfolgreiche Anmeldung

        return res.status(200).json({
            success: true,
            username: user.username,
            role: user.role
        });

    } catch (error) {

        console.error("OCG: Interner Anmeldefehler.");

        return res.status(500).json({
            success: false,
            error: "Anmeldung derzeit nicht moeglich."
        });
    }
};
