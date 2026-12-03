/**
 * OCG Betriebsplanverwaltung
 * Version: 0.2.1 TEST
 * Datei: app.js
 */

"use strict";

let aktuellerBenutzer = null;
let statusPruefungAktiv = false;
let abmeldungAktiv = false;
let sitzungsPruefungAktiv = false;
let sitzungsTimer = null;


/* ========================================
   01 - Initialisierung
   ======================================== */

document.addEventListener("DOMContentLoaded", async function () {

  initialisiereNavigation();
  initialisiereSystemstatus();
  initialisiereAbmeldung();

  const refreshButton = document.getElementById("refreshStatus");

  if (refreshButton) {
    refreshButton.disabled = true;
  }

  const gueltigeSitzung = await pruefeSitzung();

  if (!gueltigeSitzung) {
    return;
  }

  pruefeSystemstatus();

  // Sitzung alle 60 Sekunden kontrollieren

  sitzungsTimer = window.setInterval(function () {

    pruefeSitzung();

  }, 60000);

  // Sitzung bei Rueckkehr zum Browserfenster pruefen

  document.addEventListener("visibilitychange", function () {

    if (document.visibilityState === "visible") {

      pruefeSitzung();

    }

  });

  window.addEventListener("pageshow", function (event) {

    if (event.persisted) {

      pruefeSitzung();

    }

  });

});


/* ========================================
   02 - Sitzungspruefung
   ======================================== */

async function pruefeSitzung() {

  if (abmeldungAktiv || sitzungsPruefungAktiv) {
    return false;
  }

  sitzungsPruefungAktiv = true;

  try {

    const response = await fetch("/api/session", {

      method: "GET",
      credentials: "same-origin",
      cache: "no-store",
      signal: AbortSignal.timeout(10000)

    });

    if (abmeldungAktiv) {
      return false;
    }

    if (response.status === 401) {

      zurAnmeldung();

      return false;

    }

    if (!response.ok) {

      throw new Error("Sitzungspruefung fehlgeschlagen.");

    }

    const daten = await response.json();

    if (abmeldungAktiv) {
      return false;
    }

    if (
      daten.authenticated !== true ||
      !["admin", "viewer"].includes(daten.role)
    ) {

      zurAnmeldung();

      return false;

    }

    aktuellerBenutzer = {

      username: daten.username,
      role: daten.role,
      canEdit: daten.role === "admin" &&
               daten.canEdit === true,
      expiresAt: daten.expiresAt

    };

    aktualisiereBenutzeranzeige();

    return true;

  } catch (error) {

    if (!abmeldungAktiv) {

      zurAnmeldung();

    }

    return false;

  } finally {

    sitzungsPruefungAktiv = false;

  }

}


/* ========================================
   03 - Benutzeranzeige
   ======================================== */

function aktualisiereBenutzeranzeige() {

  if (!aktuellerBenutzer) {
    return;
  }

  const logoutButton = document.getElementById("logoutButton");

  if (aktuellerBenutzer.role === "admin") {

    setzeText("userDisplay", "Administrator");
    setzeText("userPermission", "Bearbeitungsrechte");

  } else {

    setzeText("userDisplay", "Betrachter");
    setzeText("userPermission", "Nur Lesezugriff");

  }

  document.body.dataset.role = aktuellerBenutzer.role;

  document.body.dataset.canEdit =
    String(aktuellerBenutzer.canEdit);

  if (logoutButton && !abmeldungAktiv) {

    logoutButton.disabled = false;

  }

}


/* ========================================
   04 - Weiterleitung zur Anmeldung
   ======================================== */

function zurAnmeldung() {

  aktuellerBenutzer = null;

  delete document.body.dataset.role;
  delete document.body.dataset.canEdit;

  if (sitzungsTimer !== null) {

    window.clearInterval(sitzungsTimer);
    sitzungsTimer = null;

  }

  window.location.replace("/login.html");

}


/* ========================================
   05 - Abmeldung initialisieren
   ======================================== */

function initialisiereAbmeldung() {

  const button = document.getElementById("logoutButton");

  if (!button) {
    return;
  }

  button.addEventListener("click", function () {

    meldeBenutzerAb();

  });

}


/* ========================================
   06 - Benutzer abmelden
   ======================================== */

async function meldeBenutzerAb() {

  if (abmeldungAktiv) {
    return;
  }

  abmeldungAktiv = true;

  const button = document.getElementById("logoutButton");

  if (button) {

    button.disabled = true;
    button.textContent = "Abmeldung läuft …";

  }

  versteckeSystemmeldung();

  let erfolgreich = false;

  try {

    const response = await fetch("/api/logout", {

      method: "POST",
      credentials: "same-origin",
      cache: "no-store",
      signal: AbortSignal.timeout(10000)

    });

    const daten = await response.json();

    if (!response.ok || daten.success !== true) {

      throw new Error("Abmeldung fehlgeschlagen.");

    }

    erfolgreich = true;

    zurAnmeldung();

  } catch (error) {

    zeigeSystemmeldung(
      "Die Abmeldung ist fehlgeschlagen. Bitte erneut versuchen.",
      "error"
    );

  } finally {

    if (!erfolgreich) {

      abmeldungAktiv = false;

      if (button) {

        button.disabled = false;
        button.textContent = "Abmelden";

      }

    }

  }

}


/* ========================================
   07 - Systemmeldungen
   ======================================== */

function zeigeSystemmeldung(nachricht, typ = "") {

  const element = document.getElementById("systemMessage");

  if (!element) {
    return;
  }

  element.className = "system-message";

  if (typ) {

    element.classList.add(typ);

  }

  element.textContent = nachricht;
  element.hidden = false;

}


function versteckeSystemmeldung() {

  const element = document.getElementById("systemMessage");

  if (!element) {
    return;
  }

  element.hidden = true;
  element.textContent = "";
  element.className = "system-message";

}


/* ========================================
   08 - Navigation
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
   09 - Systemstatus initialisieren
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
   10 - Statusanzeige aktualisieren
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
   11 - Systemstatus abfragen
   ======================================== */

async function pruefeSystemstatus() {

  if (
    statusPruefungAktiv ||
    abmeldungAktiv ||
    !aktuellerBenutzer
  ) {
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
      credentials: "same-origin",
      cache: "no-store",
      signal: AbortSignal.timeout(40000)

    });

    if (response.status === 401) {

      zurAnmeldung();

      return;

    }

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

      button.disabled =
        !aktuellerBenutzer || abmeldungAktiv;

      button.textContent = "Status aktualisieren";

    }

  }

}
