#!/usr/bin/env python3
"""source_check.py — vérifier qu'une URL de source *sert bien le texte annoncé*.

`pr_check.py --check-urls` valide un code HTTP. C'est insuffisant : le 2026-12-02, quatre
URLs Perseus (`text=Apol`, `text=Phaed`, `text=Prot`, `text=Lach`) ont passé la porte en
répondant `200` sur une page dont le `<title>` était **« No document found »**. Une fiche
sourcée avec une page morte est plus dangereuse qu'une fiche sans source : elle a l'air
vérifiée.

Ce script fait ce que la porte ne fait pas :

  1. **GET** (pas HEAD : Perseus, Wikisource et Britannica refusent HEAD) avec un
     User-Agent explicite.
  2. **Lit le `<title>`** et compare à une liste de signatures d'erreur douce
     (« No document found », « Page introuvable », « 404 », « Attention Required »…).
  3. **Suit la redirection** et rapporte l'URL finale si elle a changé de nature.
  4. **Contrôle le domaine** : un hôte injoignable depuis cette machine (TLS, timeout) est
     signalé `INJOIGNABLE`, distinct d'un `MORT`.

Trois verdicts bloquants et deux avertissements :

    OK           la page répond et son titre ne sent pas l'erreur
    MORT        404/410, DNS inexistant, connexion refusée
    FAUSSE      200, mais le titre est une page d'erreur (« No document found »)
    INJOIGNABLE TLS cassé, timeout — ne prouve pas que la page n'existe pas
    BLOQUÉ      403/429/503 : anti-bot, à rouvrir dans un navigateur

Usage :
    python3 scripts/source_check.py C_Philosophes/Socrate.md
    python3 scripts/source_check.py --changed            # fiches modifiées dans git
    python3 scripts/source_check.py https://exemple.org  # URLs nues
    python3 scripts/source_check.py D_Oeuvres/X/*.md --json

Code de sortie 1 si une URL est MORTE ou FAUSSE. Les avertissements ne bloquent pas.

Ce script n'est **pas** dans `quality_gate.py` : la porte doit rester exécutable sans réseau.
Il se lance avant le push, à côté de `pr_check.py --check-urls`.
"""
from __future__ import annotations

import argparse
import json
import os
import re
import subprocess
import sys
import time
import urllib.error
import urllib.request

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
# UA court et explicite. Mesuré le 2026-12-02 : un UA complet « Chrome 140 sur macOS »
# se fait bloquer en 403 par Perseus (« Please update your browser »), le même hôte
# répond 200 à un UA simple. Ne pas rallonger cette chaîne.
UA = "Mozilla/5.0 (compatible; Philo-source-check/1.0; +https://philo.page)"
TIMEOUT = 25

URL_RE = re.compile(r"\]\((https?://[^\s)]+)\)")
SOURCES_HEADING = re.compile(r"^##\s+Sources\s*$", re.M | re.I)
NEXT_HEADING = re.compile(r"^##\s", re.M)

# Titres qui trahissent une page d'erreur servie en 200.
ERREUR_DOUCE = (
    "no document found",
    "page introuvable",
    "document introuvable",
    "not found",
    "404",
    "attention required",
    "please update your browser",
    "just a moment",
    "access denied",
    "forbidden",
    "erreur 404",
    "page inexistante",
)


def sources_section(text: str) -> str:
    """Le corps de la section `## Sources`, ou tout le texte s'il n'y en a pas."""
    m = SOURCES_HEADING.search(text)
    if not m:
        return text
    suite = NEXT_HEADING.search(text, m.end())
    return text[m.end(): suite.start() if suite else len(text)]


def urls_de(chemin: str) -> list[str]:
    with open(chemin, encoding="utf-8", errors="replace") as f:
        texte = f.read()
    vus, sortie = set(), []
    for u in URL_RE.findall(sources_section(texte)):
        u = u.rstrip(".,;:")
        if u not in vus:
            vus.add(u)
            sortie.append(u)
    return sortie


def titre(html: str) -> str:
    m = re.search(r"<title[^>]*>(.*?)</title>", html, re.S | re.I)
    if not m:
        return ""
    return re.sub(r"\s+", " ", m.group(1)).strip()


def lire(url: str) -> tuple[str, str, str, str]:
    """Retourne (verdict, detail, url_finale, titre)."""
    req = urllib.request.Request(url, method="GET",
                                 headers={"User-Agent": UA, "Accept-Language": "fr,en"})
    try:
        with urllib.request.urlopen(req, timeout=TIMEOUT) as r:
            corps = r.read(400_000).decode("utf-8", "replace")
            if r.status >= 400:
                return "BLOQUÉ", f"HTTP {r.status}", r.geturl(), titre(corps)
            tit = titre(corps)
            bas = tit.lower()
            for sig in ERREUR_DOUCE:
                if sig in bas:
                    return "FAUSSE", f"HTTP {r.status} mais titre = « {tit[:70]} »", r.geturl(), tit
            if not corps.strip():
                return "FAUSSE", "corps vide", r.geturl(), tit
            return "OK", f"HTTP {r.status}", r.geturl(), tit
    except urllib.error.HTTPError as e:
        try:
            corps = e.read(200_000).decode("utf-8", "replace")
        except Exception:
            corps = ""
        tit = titre(corps)
        if e.code in (404, 410):
            return "MORT", f"HTTP {e.code}", url, tit
        if e.code in (403, 429, 503):
            return "BLOQUÉ", f"HTTP {e.code} (anti-bot)", url, tit
        return "BLOQUÉ", f"HTTP {e.code}", url, tit
    except urllib.error.URLError as e:
        raison = str(e.reason)
        bas = raison.lower()
        # DNS et connexion refusée d'abord : « nodename nor servname » contient « name »,
        # que le test TLS ci-dessous prendrait pour une erreur de certificat.
        if ("nodename" in bas or "name or service" in bas or "no address" in bas
                or "refused" in bas or "unreachable" in bas):
            return "MORT", f"DNS/connexion : {raison[:80]}", url, ""
        if "certificate" in bas or "ssl" in bas or "tls" in bas:
            return "INJOIGNABLE", f"TLS : {raison[:80]}", url, ""
        return "INJOIGNABLE", raison[:80], url, ""
    except (TimeoutError, OSError) as e:
        return "INJOIGNABLE", f"timeout/erreur : {e}"[:80], url, ""


def lire_avec_reprise(url: str) -> tuple[str, str, str, str]:
    """`lire`, plus une pause : Perseus coupe la connexion sur des requêtes trop rapprochées.

    Mesuré le 2026-12-02 : quatre requêtes d'affilée → `[Errno 54] Connection reset by peer`
    sur les suivantes ; la même URL réessayée seul répond 200. Une reprise après 3 s suffit.
    """
    verdict, detail, finale, tit = lire(url)
    for pause in (3, 6):
        if verdict != "INJOIGNABLE":
            break
        time.sleep(pause)
        verdict, detail, finale, tit = lire(url)
    return verdict, detail, finale, tit


def fichiers_modifies() -> list[str]:
    """Fiches ajoutées/modifiées depuis origin/main (repli : HEAD)."""
    for base in ("origin/main...HEAD", "HEAD"):
        proc = subprocess.run(
            ["git", "diff", "--name-only", "--diff-filter=AM", base],
            cwd=ROOT, capture_output=True, text=True,
        )
        if proc.returncode == 0:
            return [l.strip() for l in proc.stdout.splitlines()
                    if l.strip().endswith(".md") and os.path.isfile(os.path.join(ROOT, l.strip()))]
    return []


def main(argv: list[str]) -> int:
    ap = argparse.ArgumentParser(description="Vérifier que les URLs de source servent le texte annoncé.")
    ap.add_argument("cibles", nargs="*", help="fiches Markdown, ou URLs nues")
    ap.add_argument("--changed", action="store_true", help="fiches modifiées dans git")
    ap.add_argument("--json", action="store_true", help="sortie machine")
    args = ap.parse_args(argv)

    cibles: list[str] = list(args.cibles)
    if args.changed:
        cibles += fichiers_modifies()
    if not cibles:
        ap.error("donne une fiche, une URL, ou --changed")

    a_verifier: list[tuple[str, str]] = []   # (origine, url)
    for c in cibles:
        if c.startswith(("http://", "https://")):
            a_verifier.append(("(url nue)", c))
            continue
        chemin = c if os.path.isabs(c) else os.path.join(ROOT, c)
        if not os.path.isfile(chemin):
            print(f"✗ fichier absent : {c}", file=sys.stderr)
            continue
        for u in urls_de(chemin):
            a_verifier.append((c, u))

    if not a_verifier:
        print("Aucune URL trouvée dans une section ## Sources.", file=sys.stderr)
        return 1

    resultats = []
    for i, (origine, url) in enumerate(a_verifier):
        if i:
            time.sleep(1.5)
        verdict, detail, finale, tit = lire_avec_reprise(url)
        resultats.append({"fiche": origine, "url": url, "verdict": verdict,
                          "detail": detail, "finale": finale, "titre": tit})

    bloquantes = [r for r in resultats if r["verdict"] in ("MORT", "FAUSSE")]

    if args.json:
        print(json.dumps({"resultats": resultats,
                          "bloquantes": len(bloquantes)}, ensure_ascii=False, indent=2))
    else:
        largeur = max(len(r["url"]) for r in resultats)
        print("═" * 78)
        print("VÉRIFICATION DES SOURCES — la page sert-elle le texte annoncé ?")
        print("═" * 78)
        for r in resultats:
            marque = {"OK": "✓", "MORT": "✗", "FAUSSE": "✗",
                      "BLOQUÉ": "~", "INJOIGNABLE": "~"}[r["verdict"]]
            print(f"{marque} {r['verdict']:<12} {r['url'][:largeur]}")
            print(f"    {r['detail']}")
            if r["titre"]:
                print(f"    titre : {r['titre'][:100]}")
            if r["finale"] != r["url"]:
                print(f"    → {r['finale']}")
        print("-" * 78)
        par_verdict: dict[str, int] = {}
        for r in resultats:
            par_verdict[r["verdict"]] = par_verdict.get(r["verdict"], 0) + 1
        print("  · ".join(f"{k} {v}" for k, v in sorted(par_verdict.items())))
        if bloquantes:
            print("\n✗ BLOQUANT : une page morte ou une page d'erreur servie en 200.")
            print("  Corriger l'URL (et vérifier le locus), pas la supprimer.")
        elif par_verdict.get("INJOIGNABLE") or par_verdict.get("BLOQUÉ"):
            print("\n~ Avertissement : hôte injoignable ou anti-bot depuis cette machine.")
            print("  Ne prouve pas que la source est fausse ; rouvrir au navigateur.")
        else:
            print("\n✓ Toutes les sources répondent et servent leur texte.")

    return 1 if bloquantes else 0


if __name__ == "__main__":
    raise SystemExit(main(sys.argv[1:]))
