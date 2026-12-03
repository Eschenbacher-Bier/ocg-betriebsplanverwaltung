
/**
 * OCG Betriebsplanverwaltung
 * Version: 0.1.1 TEST
 * Datei: app.js
 */


/* ========================================
   01 - Initialisierung
   ======================================== */

document.addEventListener("DOMContentLoaded", function () {

  initialisiereNavigation();
  initialisiereSystemstatus();

  pruefeSystemstatus();

});


/* ========================================
   02 - Navigation
   ======================================== */

function initialisiereNavigation() {

  const menuToggle = document.getElementById("menuToggle");
  const sidebar = document.getElementById("sidebar");

  if (!menuToggle || !sidebar) {
    return;
  }

  menuToggle.addEventListener("click", function () {

    const eingeklappt = sidebar.classList.toggle("collapsed");

    menuToggle.setAttribute(
      "aria-expanded",
      String(!eingeklappt)
    );

  });

}


/* ========================================
   03 - Systemstatus initialisieren
   ======================================== */

function initialisiereSystemstatus() {

  const button = document.getElementById("refreshStatus");

  if (button) {

    button.addEventListener("click", function () {

      pruefeSystemstatus();

    });

  }

}


/* ========================================
   04 - Statusanzeige aktualisieren
   ======================================== */

function setzeStatus(id, status, text) {

  const element = document.getElementById(id);

  if (!element) {
    return;
  }

  element.className = "status " + status;
  element.textContent = text;

}


function setzeText(id, text) {

  const element = document.getElementById(id);

  if (element) {
    element.textContent = text;
  }

}


/* ========================================
   05 - Systemstatus abfragen
   ======================================== */

let statusPruefungAktiv = false;

async function pruefeSystemstatus() {

  if (statusPruefungAktiv) {
    return;
  }

  statusPruefungAktiv = true;

  const button = document.getElementById("refreshStatus");

  if (button) {
    button.disabled = true;
    button.textContent = "Wird geprüft...";
  }

  setzeStatus("statusVercel", "loading", "Wird geprüft");
  setzeStatus("statusAppsScript", "loading", "Wird geprüft");
  setzeStatus("statusAPI", "loading", "Wird geprüft");

  setzeStatus("statusDatenbank", "pending", "Noch nicht geprüft");
  setzeStatus("statusDrive", "pending", "Noch nicht geprüft");

  setzeText("statusAntwortzeit", "–");
  setzeText("lastCheck", "Systemprüfung läuft...");

  try {

    const response = await fetch("/api/ping", {
      method: "GET",
      cache: "no-store",
      signal: AbortSignal.timeout(40000)
    });

    setzeStatus("statusVercel", "online", "Erreichbar");

    const daten = await response.json();

    if (Number.isFinite(daten.dauerMs)) {

      setzeText(
        "statusAntwortzeit",
        (daten.dauerMs / 1000).toLocaleString("de-DE", {
          minimumFractionDigits: 2,
          maximumFractionDigits: 2
        }) + " s"
      );

    }

    if (response.ok && daten.success === true) {

      setzeStatus("statusVercel", "online", "Online");
      setzeStatus("statusAppsScript", "online", "Online");
      setzeStatus("statusAPI", "online", "Verbunden");

      setzeText(
        "lastCheck",
        "Letzte erfolgreiche Prüfung: " +
        new Date().toLocaleString("de-DE")
      );

      if (daten.version) {

        setzeText(
          "appVersion",
          "Version " + daten.version + " TEST"
        );

      }

    } else {

      if (daten.error === "Backend-Anfrage abgelehnt.") {

        setzeStatus(
          "statusAppsScript",
          "online",
          "Erreichbar"
        );

        setzeStatus(
          "statusAPI",
          "offline",
          "Zugriff fehlgeschlagen"
        );

      } else {

        setzeStatus(
          "statusAppsScript",
          "pending",
          "Nicht bestätigt"
        );

        setzeStatus(
          "statusAPI",
          "offline",
          "Verbindungsfehler"
        );

      }

      setzeText(
        "lastCheck",
        "Systemprüfung fehlgeschlagen: " +
        new Date().toLocaleString("de-DE")
      );

    }

  } catch (error) {

    setzeStatus(
      "statusVercel",
      "pending",
      "Nicht bestätigt"
    );

    setzeStatus(
      "statusAppsScript",
      "pending",
      "Nicht bestätigt"
    );

    setzeStatus(
      "statusAPI",
      "offline",
      "Keine gültige Antwort"
    );

    setzeText(
      "lastCheck",
      "Systemprüfung fehlgeschlagen: " +
      new Date().toLocaleString("de-DE")
    );

  } finally {

    statusPruefungAktiv = false;

    if (button) {
      button.disabled = false;
      button.textContent = "Status aktualisieren";
    }

  }

}
