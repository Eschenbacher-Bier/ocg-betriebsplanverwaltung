
/**
 * OCG Betriebsplanverwaltung
 * Version: 0.1.0 TEST
 * Datei: api/ping.js
 *
 * Verbindungstest zu Google Apps Script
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
      error: "API-Konfiguration unvollstaendig."
    });
  }

  try {

    const response = await fetch(appsScriptUrl, {
      method: "POST",
      headers: {
        "Content-Type": "application/json"
      },
      body: JSON.stringify({
        aktion: "ping",
        apiSecret: apiSecret
      }),
      redirect: "follow",
      signal: AbortSignal.timeout(15000)
    });

    if (!response.ok) {
      throw new Error("Backend nicht erreichbar.");
    }

    const daten = await response.json();

    if (daten.success !== true) {
      return res.status(502).json({
        success: false,
        error: "Backend-Anfrage abgelehnt."
      });
    }

    return res.status(200).json({
      success: true,
      app: "OCG Betriebsplanverwaltung",
      version: "0.1.0",
      umgebung: "TEST",
      vercel: "online",
      appsScript: "online",
      timestamp: new Date().toISOString()
    });

  } catch (error) {

    return res.status(502).json({
      success: false,
      error: "Verbindung zu Apps Script fehlgeschlagen."
    });

  }

};
