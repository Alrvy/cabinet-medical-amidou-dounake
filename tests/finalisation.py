"""Validation locale avec Chromium et un Supabase entièrement simulé."""
import json
import os
import re
import subprocess
from datetime import date
from pathlib import Path
from tempfile import TemporaryDirectory
from urllib.parse import urlparse

from playwright.sync_api import expect, sync_playwright

ROOT = Path(__file__).resolve().parents[1]
URL = "http://localhost:8000"
WIDTHS = (320, 360, 375, 390, 412, 768, 1024, 1366, 1920)
ROLES = {
    "admin": ["patients", "imagerie", "rdv", "caisse", "stock", "utilisateurs"],
    "medecin": ["patients", "imagerie", "rdv", "caisse", "stock"],
    "infirmier": ["patients", "imagerie", "rdv", "stock"],
    "secretaire": ["patients", "rdv", "caisse"],
}
ROWS = {
    "patients": "#pat-body tr",
    "imagerie": ".imagerie-examen",
    "rdv": "#rdv-body tr",
    "caisse": "#cs-body tr",
    "stock": "#st-body tr",
    "utilisateurs": "#usr-body tr",
}
errors = []


def page(browser, width=390, **fixture):
    context = browser.new_context(viewport={"width": width, "height": 850}, has_touch=width < 768)
    context.add_init_script(
        "window.fixture = " + json.dumps(fixture) + "; window.fixtureTables = [];"
    )
    appointment = {"status": 201, "requests": 0}

    def route(request):
        url = urlparse(request.request.url)
        if url.hostname == "localhost":
            request.continue_()
        elif url.hostname == "cdn.jsdelivr.net" and "supabase-js" in url.path:
            request.fulfill(path=ROOT / "tests/faux-supabase.js", content_type="text/javascript")
        elif url.path == "/rest/v1/rendez_vous" and request.request.method == "POST":
            appointment["requests"] += 1
            if appointment["status"] == 0:
                request.abort()
            else:
                request.fulfill(status=appointment["status"], headers={"access-control-allow-origin": "*"})
        else:
            request.abort()

    context.set_default_timeout(5000)
    tab = context.new_page()
    tab.route(re.compile(r"^https?://(?!localhost:8000/)"), route)
    tab.on("pageerror", lambda error: errors.append(str(error)))
    return tab, appointment


def no_overflow(tab):
    assert tab.evaluate("document.documentElement.scrollWidth === innerWidth"), tab.viewport_size


def module(tab, name):
    if tab.locator("#module-menu").is_visible():
        tab.click("#module-menu")
    tab.click('[data-tab="' + name + '"]')
    expect(tab.locator(ROWS[name]).first).to_be_visible()
    assert tab.get_attribute('[data-tab="' + name + '"]', "aria-current") == "page"
    no_overflow(tab)


def public(browser):
    tab, endpoint = page(browser)
    tab.goto(URL + "/index.html")
    assert tab.locator("[data-horaires]").all_text_contents() == ["Ouvert 24 h/24, 7 j/7"] * 3
    assert tab.locator(".logo img").evaluate("(img) => img.complete && img.naturalWidth > 0")
    tab.click(".nav-toggle")
    expect(tab.locator("#public-nav")).to_be_visible()
    tab.keyboard.press("Escape")
    expect(tab.locator("#public-nav")).to_be_hidden()
    expect(tab.locator(".nav-toggle")).to_be_focused()
    for width in WIDTHS:
        tab.set_viewport_size({"width": width, "height": 850})
        no_overflow(tab)
    tab.set_viewport_size({"width": 390, "height": 850})
    tab.screenshot(path=ROOT / "docs/captures/site-mobile.png", animations="disabled")
    tab.click('#rdv-form button[type="submit"]')
    assert not tab.locator("#rdv-form").evaluate("(form) => form.checkValidity()")
    for code in (400, 0, 201):
        endpoint["status"] = code
        tab.fill('[name="nom"]', "Personne fictive")
        tab.fill('[name="tel"]', "00000000")
        tab.fill('[name="date"]', date.today().isoformat())
        tab.locator("#rdv-form").evaluate("(form) => { form.requestSubmit(); form.requestSubmit(); }")
        if code == 201:
            expect(tab.locator("#rdv-ok")).to_contain_text("a été enregistrée")
            expect(tab.locator("#rdv-whatsapp")).to_be_visible()
            assert "Personne" not in tab.get_attribute("#rdv-whatsapp", "href")
            expect(tab.locator('[name="nom"]')).to_have_value("")
        else:
            expect(tab.locator("#rdv-error")).not_to_be_empty()
            expect(tab.locator("#rdv-ok")).to_be_empty()
            expect(tab.locator('[name="nom"]')).to_have_value("Personne fictive")
    assert endpoint["requests"] == 3
    tab.context.close()
    print("Site, menu, horaires, logo, formulaire et réponses 400 / réseau / 201 : OK")


def printing(tab, selector, logo, filename):
    # Chromium peut bloquer les images de la fenêtre about:blank avec le routage CDP actif.
    # À ce stade le SDK est remplacé et la fenêtre d’impression ne charge que le logo local.
    tab.unroute_all(behavior="wait")
    # Conserver le déclenchement applicatif sans ouvrir le dialogue natif de Chromium.
    tab.evaluate("""() => {
        if (window.testOpen) return;
        const original = window.open;
        window.open = (...args) => {
            const popup = original.apply(window, args);
            popup.print = () => {
                popup.document.body.dataset.logoPret = String(
                    Array.from(popup.document.images).every(img => img.complete && img.naturalWidth > 0)
                );
            };
            return popup;
        };
        window.testOpen = true;
    }""")
    with tab.expect_popup() as popup:
        tab.click(selector)
    printed = popup.value
    expect(printed.locator("img")).to_have_attribute("src", re.compile(logo + r"\.svg$"))
    expect(printed.locator("body")).to_have_attribute("data-logo-pret", "true")
    assert printed.locator("img").evaluate("(img) => img.complete && img.naturalWidth > 0")
    printed.pdf(path=filename, prefer_css_page_size=True, print_background=True)
    printed.close()
    info = subprocess.check_output(["pdfinfo", filename], text=True)
    taille = re.search(r"Page size:\s+([\d.]+) x ([\d.]+) pts", info)
    assert taille and all(abs(float(points) - mm * 72 / 25.4) < 1 for points, mm in zip(taille.groups(), (148, 210))), info
    return int(re.search(r"Pages:\s+(\d+)", info)[1])


def imagerie(tab, role):
    if role == "secretaire":
        assert tab.locator("#pat-imagerie").count() == 0
        assert "examens_imagerie" not in tab.evaluate("window.fixtureTables")
        return
    tab.click("#pat-imagerie")
    expect(tab.locator("#imagerie-contexte")).to_have_text("Camille Exemple <test>")
    expect(tab.locator(".imagerie-examen")).to_have_count(2)
    tab.select_option("#imagerie-type", "echographie")
    expect(tab.locator(".imagerie-examen")).to_have_count(1)
    expect(tab.locator(".imagerie-examen h3")).to_have_text("Échographie fictive")
    if role == "infirmier":
        assert tab.locator('#imagerie-ajout, [data-action="edit"]').count() == 0
    else:
        tab.click("#imagerie-ajout")
        dialog = tab.locator("#dlg-imagerie")
        dialog.locator('[name="type_examen"]').select_option("echographie")
        dialog.locator('[name="libelle"]').fill("Examen synthétique")
        dialog.locator('[name="statut"]').select_option("realise")
        dialog.get_by_role("button", name="Enregistrer").click()
        expect(dialog.get_by_role("alert")).to_contain_text("date de réalisation")
        dialog.locator('[name="date_examen"]').fill("2026-11-20")
        dialog.locator('[name="compte_rendu"]').fill("Compte rendu fictif <b>test</b>")
        tab.evaluate("window.fixture.erreurImagerie = true")
        dialog.get_by_role("button", name="Enregistrer").click()
        expect(dialog.get_by_role("alert")).to_contain_text("Réessayez")
        expect(dialog.locator('[name="compte_rendu"]')).to_have_value("Compte rendu fictif <b>test</b>")
        tab.evaluate("window.fixture.erreurImagerie = false")
        dialog.get_by_role("button", name="Enregistrer").click()
        examen = tab.locator(".imagerie-examen").filter(has_text="Examen synthétique")
        expect(examen).to_be_visible()
        examen.locator("summary").click()
        expect(examen.locator("dd").last).to_have_text("Compte rendu fictif <b>test</b>")
        assert examen.locator("dd b").count() == 0
        examen.get_by_role("button", name="Modifier l’examen").click()
        dialog.locator('[name="statut"]').select_option("annule")
        dialog.get_by_role("button", name="Enregistrer").click()
        expect(examen.locator(".badge")).to_have_text("Annulé")
    module(tab, "imagerie")
    tab.locator('#imagerie-liste [data-action="patient"]').first.click()
    expect(tab.locator("#pat-panel-imagerie .imagerie-examen").first).to_be_visible()
    tab.click("#pat-identite")
    expect(tab.locator("#pat-fiche .fiche-head h2")).to_have_text("Camille Exemple <test>")


def management(browser):
    for role, modules in ROLES.items():
        tab, _ = page(browser, role=role)
        tab.goto(URL + "/gestion.html")
        expect(tab.locator("#app")).to_be_visible()
        assert tab.locator("#tabs button").evaluate_all("(buttons) => buttons.map(b => b.dataset.tab)") == modules
        widths = WIDTHS if role == "admin" else (390, 1366)
        for width in widths:
            tab.set_viewport_size({"width": width, "height": 850})
            for name in modules:
                module(tab, name)
        tab.set_viewport_size({"width": 1366, "height": 850})
        if role == "admin":
            tab.click("#menu-collapse")
            expect(tab.locator("#tabs .tab__label").first).to_be_hidden()
            assert tab.locator("#tabs .tab svg").first.is_visible()
            module(tab, "caisse")
            tab.click("#cs-tarifs")
            expect(tab.locator("#tf-add")).to_be_visible()
            expect(tab.locator("#cs-add")).to_be_hidden()
            tab.click("#cs-encaissements")
            tab.click("#cs-add")
            expect(tab.locator("#dlg-pay")).to_be_visible()
            tab.keyboard.press("Escape")
            tab.click("#menu-collapse")
            expect(tab.locator("#tabs .tab__label").first).to_be_visible()
            tab.evaluate("window.scrollTo({top: 0, behavior: 'instant'})")
            tab.screenshot(path=ROOT / "docs/captures/gestion-desktop.png", animations="disabled")
        tab.set_viewport_size({"width": 390, "height": 320})
        module(tab, "rdv")
        tab.set_viewport_size({"width": 390, "height": 850})
        if role == "admin":
            tab.click("#module-menu")
            expect(tab.locator("#gestion-sidebar")).to_be_visible()
            tab.keyboard.press("Escape")
            expect(tab.locator("#gestion-sidebar")).to_be_hidden()
            expect(tab.locator("#module-menu")).to_be_focused()
            tab.evaluate("window.scrollTo({top: 0, behavior: 'instant'})")
            tab.screenshot(path=ROOT / "docs/captures/gestion-mobile.png", animations="disabled")
            tab.select_option("#rdv-filter", "tous")
            tab.click("#rdv-add")
            expect(tab.locator("#dlg-rdv")).to_be_visible()
            tab.locator("#form-rdv button[type=button]").first.focus()
            tab.keyboard.press("Escape")
            expect(tab.locator("#dlg-rdv")).to_be_hidden()
            tab.click("#rdv-add")
            tab.fill('#form-rdv [name="nom"]', "Personne fictive")
            tab.fill('#form-rdv [name="telephone"]', "00000000")
            tab.click("#form-rdv button.btn:not([type])")
            expect(tab.locator("#rdv-form-err")).to_contain_text("Réessayez")
            expect(tab.locator('#form-rdv [name="nom"]')).to_have_value("Personne fictive")
            tab.locator("#dlg-rdv [data-close]").click()
            module(tab, "stock")
            tab.fill("#st-search", "introuvable")
            expect(tab.locator("#st-empty")).to_be_visible()
            tab.fill("#st-search", "")
            expect(tab.locator("#st-body tr")).to_have_count(1)
            tab.click("#st-history")
            expect(tab.locator("#dlg-history")).to_be_visible()
            tab.keyboard.press("Escape")
            module(tab, "utilisateurs")
            tab.click("#usr-journal")
            expect(tab.locator("#jr-refresh")).to_be_visible()
            tab.click("#usr-droits")
            expect(tab.locator(".droits")).to_be_visible()
            tab.click("#usr-comptes")
            tab.click("#usr-add")
            invitation = tab.get_by_role("dialog", name="Inviter un utilisateur")
            expect(invitation).to_be_visible()
            expect(invitation.locator('[name="password"]')).to_have_count(0)
            invitation.locator('[name="nom"]').fill("Personnel fictif")
            invitation.locator('[name="email"]').fill("personnel@example.invalid")
            tab.evaluate("window.fixture.refusInvitation = true")
            invitation.get_by_role("button", name="Envoyer l’invitation").click()
            expect(invitation.get_by_role("alert")).to_have_text("Envoi indisponible.")
            expect(invitation.locator('[name="email"]')).to_have_value("personnel@example.invalid")
            tab.evaluate("window.fixture.refusInvitation = false")
            invitation.get_by_role("button", name="Envoyer l’invitation").click()
            expect(invitation).to_be_hidden()
            assert tab.evaluate("window.fixtureInvitation") == {
                "name": "gerer-utilisateurs",
                "body": {"action": "inviter", "nom": "Personnel fictif", "email": "personnel@example.invalid", "role": "secretaire"},
            }
        module(tab, "patients")
        tab.locator(".fiche-link").click()
        expect(tab.locator("#pat-fiche .fiche-head h2")).to_have_text("Camille Exemple <test>")
        assert tab.locator("#pat-fiche test").count() == 0
        if role == "secretaire":
            assert tab.get_by_role("tab").all_text_contents() == ["Identité", "Paiements"]
        else:
            tab.locator("#pat-identite").focus()
            tab.keyboard.press("ArrowRight")
            expect(tab.locator("#pat-medical")).to_be_focused()
            expect(tab.locator("#pat-panel-medical")).to_be_visible()
            expect(tab.locator("#pat-panel-identite")).to_be_hidden()
            tab.click("#pat-identite")
        tab.click("#pat-edit")
        ancien = tab.get_by_role("dialog", name="Modifier le patient")
        expect(ancien.locator('[name="age_valeur"]')).to_have_value(str(date.today().year - 2000))
        expect(ancien.locator('[name="date_naissance"]')).to_have_count(0)
        ancien.get_by_role("button", name="Annuler").click()
        imagerie(tab, role)
        if role == "admin":
            tab.click("#pat-constantes")
            tab.click("#const-add")
            constantes = tab.get_by_role("dialog", name="Prise de constantes")
            constantes.get_by_role("button", name="Enregistrer").click()
            expect(constantes).to_be_hidden()
            expect(tab.get_by_text("Aucune constante enregistrée.")).to_be_visible()
            tab.click("#const-add")
            constantes.locator('[name="note"]').fill("Note fictive seule")
            constantes.get_by_role("button", name="Enregistrer").click()
            expect(tab.get_by_text("Note fictive seule")).to_be_visible()
            tab.click("#const-add")
            constantes.locator('[name="tension_sys"]').fill("11.5")
            constantes.get_by_role("button", name="Enregistrer").click()
            expect(tab.get_by_text("TA 11,5/—", exact=True)).to_be_visible()
            tab.click("#pat-consultations")
            tab.click("#consult-add")
            consultation = tab.get_by_role("dialog", name="Nouvelle consultation")
            consultation.locator('[name="motif"]').fill("Consultation fictive sans constante")
            consultation.get_by_role("button", name="Enregistrer").click()
            expect(tab.get_by_text("Consultation fictive sans constante")).to_be_visible()
            tab.click("#pat-consultations")
            tab.click("#consult-add")
            consultation.locator('[name="motif"]').fill("Consultation fictive avec tension partielle")
            consultation.locator('[name="c_tension_dia"]').fill("7")
            consultation.get_by_role("button", name="Enregistrer").click()
            expect(tab.get_by_text("Consultation fictive avec tension partielle")).to_be_visible()
            expect(tab.locator("#pat-panel-consultations")).to_contain_text("TA —/7")
        if role == "admin":
            tab.click("#pat-back")
            tab.fill("#pat-search", "introuvable")
            expect(tab.locator("#pat-empty")).to_contain_text("Aucun patient trouvé")
            tab.fill("#pat-search", "")
            tab.locator(".fiche-link").click()
            tab.click("#pat-pay")
            expect(tab.locator("#view-caisse.view-off #dlg-pay")).to_be_visible()
            tab.keyboard.press("Escape")
            with TemporaryDirectory() as tmp:
                tab.click("#pat-ordonnances")
                assert printing(tab, "[data-print-ordo]", "logo-ordonnance", tmp + "/ordonnance.pdf") == 1
                tab.evaluate("window.fixtureLongue()")
                assert printing(tab, "[data-print-ordo]", "logo-ordonnance", tmp + "/ordonnance-longue.pdf") > 1
                text = subprocess.check_output(["pdftotext", tmp + "/ordonnance-longue.pdf", "-"], text=True)
                assert "Élément fictif 30" in text
                assert "Meilleure Santé" in text
                tab.click("#pat-paiements")
                assert printing(tab, "[data-print-recu]", "logo", tmp + "/recu.pdf") == 1
        if role == "secretaire":
            assert not set(tab.evaluate("window.fixtureTables")) & {"patients_medical", "constantes", "consultations", "ordonnances"}
        if role == "admin":
            tab.click("#pat-delete")
            expect(tab.locator("#toast")).to_contain_text("reçus protégés")
        tab.click("#pat-back")
        tab.click("#pat-add")
        formulaire = tab.get_by_role("dialog", name="Nouveau patient")
        expect(formulaire).to_be_visible()
        formulaire.get_by_label("Prénom").fill("Mina")
        formulaire.locator('[name="nom"]').fill("Dossier fictif")
        formulaire.locator('[name="age_valeur"]').fill("8")
        formulaire.locator('[name="age_unite"]').select_option("mois")
        formulaire.get_by_role("button", name="Enregistrer").click()
        expect(formulaire).to_be_hidden()
        expect(tab.locator("#pat-fiche .fiche-head h2")).to_have_text("Mina Dossier fictif")
        tab.click("#pat-edit")
        modification = tab.get_by_role("dialog", name="Modifier le patient")
        expect(modification.get_by_label("Prénom")).to_have_value("Mina")
        expect(modification.locator('[name="age_valeur"]')).to_have_value("8")
        expect(modification.locator('[name="age_unite"]')).to_have_value("mois")
        modification.get_by_label("Prénom").fill("Mina corrigée")
        modification.get_by_role("button", name="Enregistrer").click()
        expect(tab.locator("#pat-fiche .fiche-head h2")).to_have_text("Mina corrigée Dossier fictif")
        expect(tab.locator(".fiche-head .muted").last).to_have_text("8 mois")
        supprimer = tab.locator("#pat-delete")
        if role == "admin":
            tab.once("dialog", lambda confirmation: confirmation.dismiss())
            supprimer.click()
            expect(tab.locator("#pat-fiche .fiche-head h2")).to_have_text("Mina corrigée Dossier fictif")
            tab.evaluate("window.fixture.refusSuppression = true")
            tab.once("dialog", lambda confirmation: confirmation.accept())
            supprimer.click()
            expect(tab.locator("#toast")).to_contain_text("Suppression non confirmée")
            tab.evaluate("window.fixture.refusSuppression = false")
            tab.once("dialog", lambda confirmation: confirmation.accept())
            supprimer.click()
            expect(tab.locator("#pat-liste")).to_be_visible()
            expect(tab.locator(".fiche-link")).to_have_count(1)
            expect(tab.locator("#toast")).to_have_text("Dossier patient supprimé.")
        else:
            expect(supprimer).to_have_count(0)
        tab.evaluate("window.fixtureExpire()")
        expect(tab.locator("#login-form")).to_be_visible()
        assert tab.locator("#views section").count() == 0
        tab.context.close()
        print(f"Gestion {role} : OK")


def login(browser):
    tab, _ = page(browser, role="admin", signedOut=True)
    tab.goto(URL + "/gestion.html")
    expect(tab.locator("#lock-screen")).to_be_visible()
    tab.screenshot(path=ROOT / "docs/captures/connexion-mobile.png", animations="disabled")
    tab.fill("#email", "test@example.invalid")
    tab.fill("#password", "invalide")
    tab.click("#login-btn")
    expect(tab.locator("#login-error")).to_contain_text("incorrect")
    tab.evaluate("window.fixture.offline = true")
    tab.click("#login-btn")
    expect(tab.locator("#login-error")).to_contain_text("connexion Internet")
    tab.evaluate("window.fixture.offline = false")
    tab.fill("#password", "exemple-fictif")
    tab.click("#login-btn")
    expect(tab.locator("#app")).to_be_visible()
    tab.click("#btn-logout")
    expect(tab.locator("#lock-screen")).to_be_visible()
    tab.context.close()
    tab, _ = page(browser, role="admin", disabled=True)
    tab.goto(URL + "/gestion.html")
    expect(tab.locator("#no-profile")).to_be_visible()
    tab.context.close()
    print("Connexion, réseau, compte désactivé et déconnexion : OK")


def theme(browser):
    tab, _ = page(browser, width=390, role="admin", signedOut=True)
    tab.set_viewport_size({"width": 1366, "height": 850})
    tab.emulate_media(color_scheme="dark")
    tab.goto(URL + "/gestion.html")
    expect(tab.locator("#lock-screen")).to_be_visible()
    assert tab.locator("#login-btn").evaluate(
        """button => button.getBoundingClientRect().right <=
           document.querySelector('#lock-screen').getBoundingClientRect().right"""
    )
    tab.set_viewport_size({"width": 390, "height": 850})
    expect(tab.locator("html")).to_have_attribute("data-gestion-theme", "dark")
    bouton = tab.locator("#lock-screen [data-theme-toggle]")
    expect(bouton).to_have_attribute("aria-pressed", "true")
    bouton.click()
    tab.reload()
    expect(tab.locator("html")).to_have_attribute("data-gestion-theme", "light")
    tab.fill("#email", "test@example.invalid")
    tab.fill("#password", "exemple-fictif")
    tab.click("#login-btn")
    expect(tab.locator("#app")).to_be_visible()
    tab.locator("#user-box [data-theme-toggle]").click()
    expect(tab.locator("html")).to_have_attribute("data-gestion-theme", "dark")
    module(tab, "caisse")
    no_overflow(tab)
    tab.set_viewport_size({"width": 1366, "height": 850})
    module(tab, "stock")
    no_overflow(tab)
    tab.context.close()
    print("Thème sombre, préférence système, mémorisation et bascule dans la gestion : OK")


def invitation(browser):
    tab, _ = page(browser, role="secretaire", signedOut=True)
    tab.goto(URL + "/invitation.html#type=invite&access_token=expire&refresh_token=fictif")
    expect(tab.locator("#invitation-etat")).to_contain_text("expiré")
    expect(tab.locator("#invitation-form")).to_be_hidden()
    tab.goto(URL + "/invitation.html?test=valide#type=invite&access_token=fictif&refresh_token=fictif")
    formulaire = tab.locator("#invitation-form")
    expect(formulaire).to_be_visible()
    assert "#" not in tab.url
    formulaire.locator('[name="password"]').fill("nouveau-fictif")
    formulaire.locator('[name="confirmation"]').fill("different-fictif")
    formulaire.get_by_role("button").click()
    expect(formulaire.get_by_role("alert")).to_contain_text("identiques")
    formulaire.locator('[name="confirmation"]').fill("nouveau-fictif")
    formulaire.get_by_role("button").click()
    expect(tab.locator("#invitation-etat")).to_contain_text("Mot de passe enregistré")
    assert tab.evaluate("window.fixtureMotDePasseModifie")
    tab.context.close()
    print("Invitation : lien expiré, confirmation et choix du mot de passe validés en simulation.")


with sync_playwright() as playwright:
    browser = playwright.chromium.launch(executable_path=os.getenv("CHROMIUM_PATH", "/usr/bin/chromium"))
    public(browser)
    login(browser)
    management(browser)
    theme(browser)
    invitation(browser)
    assert not errors, errors
    print("Aucune exception JavaScript dans les parcours testés.")
