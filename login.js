/* OCG Betriebsplanverwaltung */
/* Version 0.2.0 TEST */
/* Datei: login.js – Hauptverzeichnis */

"use strict";

document.addEventListener("DOMContentLoaded", initialisiereLogin);


/* ========================================
   INITIALISIERUNG
   ======================================== */

function initialisiereLogin() {

    const formular = document.getElementById("loginForm");
    const benutzername = document.getElementById("username");
    const passwort = document.getElementById("password");
    const loginButton = document.getElementById("loginButton");
    const togglePassword = document.getElementById("togglePassword");

    let anmeldungLaeuft = false;


    /* ========================================
       PASSWORT ANZEIGEN / AUSBLENDEN
       ======================================== */

    togglePassword.addEventListener("click", function () {

        const sichtbar = passwort.type === "password";

        passwort.type = sichtbar ? "text" : "password";

        togglePassword.textContent =
            sichtbar ? "Ausblenden" : "Anzeigen";

        togglePassword.setAttribute(
            "aria-label",
            sichtbar ? "Passwort ausblenden" : "Passwort anzeigen"
        );

        togglePassword.setAttribute(
            "aria-pressed",
            String(sichtbar)
        );

    });


    /* ========================================
       ANMELDUNG
       ======================================== */

    formular.addEventListener("submit", async function (event) {

        event.preventDefault();

        if (anmeldungLaeuft) return;

        const username = benutzername.value.trim();
        const password = passwort.value;

        if (!username || !password) {

            zeigeMeldung(
                "Bitte Benutzername und Passwort eingeben.",
                "warning"
            );

            return;

        }

        anmeldungLaeuft = true;

        loginButton.disabled = true;
        loginButton.textContent = "Anmeldung läuft …";

        benutzername.readOnly = true;
        passwort.readOnly = true;

        versteckeMeldung();

        let erfolgreich = false;

        try {

            const response = await fetch("/api/login", {

                method: "POST",

                headers: {
                    "Content-Type": "application/json"
                },

                credentials: "same-origin",
                cache: "no-store",

                body: JSON.stringify({
                    username: username,
                    password: password
                }),

                signal: AbortSignal.timeout(20000)

            });

            const data = await response.json();

            if (response.status === 401) {

                zeigeMeldung(
                    "Benutzername oder Passwort ist falsch.",
                    "error"
                );

                passwort.value = "";
                passwort.focus();

                return;

            }

            if (response.status === 429) {

                zeigeMeldung(
                    "Zu viele Anmeldeversuche. Bitte später erneut versuchen.",
                    "warning"
                );

                return;

            }

            if (!response.ok || data.success !== true) {

                zeigeMeldung(
                    "Die Anmeldung ist momentan nicht möglich.",
                    "error"
                );

                return;

            }

            erfolgreich = true;

            passwort.value = "";

            zeigeMeldung(
                "Anmeldung erfolgreich. Weiterleitung …",
                "success"
            );

            loginButton.textContent = "Angemeldet";

            window.location.replace("/");

        } catch (error) {

            zeigeMeldung(
                "Verbindung zum Server fehlgeschlagen. Bitte erneut versuchen.",
                "error"
            );

        } finally {

            if (!erfolgreich) {

                anmeldungLaeuft = false;

                loginButton.disabled = false;
                loginButton.textContent = "Anmelden";

                benutzername.readOnly = false;
                passwort.readOnly = false;

            }

        }

    });


    /* ========================================
       BESTEHENDE SITZUNG PRÜFEN
       ======================================== */

    pruefeBestehendeSitzung(loginButton);

}


/* ========================================
   SITZUNGSPRÜFUNG
   ======================================== */

async function pruefeBestehendeSitzung(loginButton) {

    loginButton.disabled = true;
    loginButton.textContent = "Sitzung wird geprüft …";

    let angemeldet = false;

    try {

        const response = await fetch("/api/session", {

            method: "GET",
            credentials: "same-origin",
            cache: "no-store",

            signal: AbortSignal.timeout(10000)

        });

        if (response.ok) {

            const data = await response.json();

            if (data.authenticated === true) {

                angemeldet = true;

                window.location.replace("/");

                return;

            }

        } else if (response.status !== 401) {

            zeigeMeldung(
                "Die bestehende Sitzung konnte nicht geprüft werden.",
                "warning"
            );

        }

    } catch (error) {

        zeigeMeldung(
            "Der Server ist momentan nicht erreichbar.",
            "warning"
        );

    } finally {

        if (!angemeldet) {

            loginButton.disabled = false;
            loginButton.textContent = "Anmelden";

        }

    }

}


/* ========================================
   MELDUNGEN
   ======================================== */

function zeigeMeldung(nachricht, typ = "") {

    const meldung = document.getElementById("loginMessage");

    meldung.className = "login-message";

    if (typ) {
        meldung.classList.add(typ);
    }

    meldung.textContent = nachricht;
    meldung.hidden = false;

}


function versteckeMeldung() {

    const meldung = document.getElementById("loginMessage");

    meldung.hidden = true;
    meldung.textContent = "";
    meldung.className = "login-message";

}
