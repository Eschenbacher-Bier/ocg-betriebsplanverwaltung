
/**
 * OCG Betriebsplanverwaltung
 * Version: 0.1.1 TEST
 * Datei: api/ping.js
 *
 * Verbindungstest mit erweiterter Fehlerdiagnose
 */

module.exports = async function handler(req, res) {

  res.setHeader("Cache-Control", "no-store");

  if (req.method !== "GET") {
    return res.status(405).json({
      success: false,
      error: "Methode nicht erlaubt."
    });
  }

  const appsScriptUrl = process.env.APPS_SCRIPT_URL;
  const apiSecret = process.env.API_SECRET;

  if (!appsScriptUrl || !apiSecret) {
    return res.status(500).json({
      success: false,
      error: "API-Konfiguration unvollstaendig.",
      urlVorhanden: Boolean(appsScriptUrl),
      secretVorhanden: Boolean(apiSecret)
    });
  }

  const start = Date.now();

  try {

    const response = await fetch(appsScriptUrl.trim(), {
      method: "POST",
      headers: {
        "Content-Type": "application/json"
      },
      body: JSON.stringify({
        aktion: "ping",
        apiSecret: apiSecret
      }),
      redirect: "follow",
      signal: AbortSignal.timeout(30000)
    });

    const antwort = await response.text();

    if (!response.ok) {
      return res.status(502).json({
        success: false,
        error: "HTTP-Fehler von Apps Script.",
        httpStatus: response.status,
        dauerMs: Date.now() - start
      });
    }

    let daten;

    try {
      daten = JSON.parse(antwort);
    } catch (error) {
      return res.status(502).json({
        success: false,
        error: "Apps Script liefert kein gueltiges JSON.",
        contentType: response.headers.get("content-type"),
        dauerMs: Date.now() - start
      });
    }

    if (daten.success !== true) {

      const bekannteFehler = [
        "Zugriff verweigert.",
        "Ungueltige Anfrage.",
        "Unbekannte Aktion.",
        "Interner API-Fehler.",
        "Direkter Zugriff nicht erlaubt.",
        "API noch nicht freigegeben."
      ];

      return res.status(502).json({
        success: false,
        error: "Backend-Anfrage abgelehnt.",
        backendFehler: bekannteFehler.includes(daten.error)
          ? daten.error
          : "Unbekannte Backend-Antwort.",
        dauerMs: Date.now() - start
      });

    }

    return res.status(200).json({
      success: true,
      app: "OCG Betriebsplanverwaltung",
      version: "0.1.1",
      umgebung: "TEST",
      vercel: "online",
      appsScript: "online",
      dauerMs: Date.now() - start,
      timestamp: new Date().toISOString()
    });

  } catch (error) {

    return res.status(502).json({
      success: false,
      error: "Verbindung zu Apps Script fehlgeschlagen.",
      fehlertyp: error.name === "TimeoutError"
        ? "TimeoutError"
        : error.name === "AbortError"
          ? "AbortError"
          : "Verbindungsfehler",
      dauerMs: Date.now() - start
    });

  }

};
