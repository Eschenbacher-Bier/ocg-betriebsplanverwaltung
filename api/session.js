// OCG Betriebsplanverwaltung
// Version 0.2.0 TEST
// Datei: api/session.js
// Pruefung der aktuellen Benutzersitzung

const {
    getCurrentUser
} = require("../lib/auth");

module.exports = async function handler(req, res) {

    res.setHeader("Cache-Control", "no-store");

    // ========================================
    // ANFRAGEMETHODE PRUEFEN
    // ========================================

    if (req.method !== "GET") {
        res.setHeader("Allow", "GET");

        return res.status(405).json({
            success: false,
            error: "Methode nicht erlaubt."
        });
    }

    // ========================================
    // SITZUNG PRUEFEN
    // ========================================

    const user = getCurrentUser(req);

    if (!user) {
        return res.status(401).json({
            success: false,
            authenticated: false,
            error: "Anmeldung erforderlich."
        });
    }

    // ========================================
    // BENUTZER UND RECHTE ZURUECKGEBEN
    // ========================================

    return res.status(200).json({
        success: true,
        authenticated: true,
        username: user.username,
        role: user.role,
        canEdit: user.role === "admin",
        expiresAt: user.expiresAt
    });
};
