// OCG Betriebsplanverwaltung
// Version 0.2.0 TEST
// Datei: api/logout.js
// Benutzerabmeldung

const {
    clearSessionCookie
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
    // SITZUNGSCOOKIE LOESCHEN
    // ========================================

    clearSessionCookie(res);

    return res.status(200).json({
        success: true,
        message: "Erfolgreich abgemeldet."
    });
};
