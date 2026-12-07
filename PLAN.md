# PLAN — Chantiers ouverts (`philo.page`)

> Feuille de route publique du coffre **Philo** : priorités éditoriales et améliorations
> techniques ouvertes aux contributeurs humains et aux agents IA.
> Pour le protocole de contribution : [`CONTRIBUTING.md`](./CONTRIBUTING.md) · [`AGENTS.md`](./AGENTS.md) · [`VERIFICATION.md`](./VERIFICATION.md).
> Pour la liste dynamique des besoins publiée sur le site : [`philo.page/api/needs.json`](https://philo.page/api/needs.json).

---

## 1. Creusements prioritaires (fiches penseurs)

Les fiches les plus centrales qui gagnent à être approfondies (mesure via `python3 scripts/rank_philosophes.py --max-lines 100` — vérifier `git log -1` avant de choisir une cible) :

- [`C_Philosophes/Levinas.md`](./C_Philosophes/Levinas.md) (19 renvois, 90 l.)
- [`C_Philosophes/Jean-Francois_Lyotard.md`](./C_Philosophes/Jean-Francois_Lyotard.md) (13 renvois, 94 l.)
- [`C_Philosophes/Freud.md`](./C_Philosophes/Freud.md) (13 renvois, 95 l.)
- [`C_Philosophes/Epictete.md`](./C_Philosophes/Epictete.md) (12 renvois, 88 l.)
- [`C_Philosophes/Simone_de_Beauvoir.md`](./C_Philosophes/Simone_de_Beauvoir.md) (12 renvois, 94 l.)
- [`C_Philosophes/Richard_Rorty.md`](./C_Philosophes/Richard_Rorty.md) (11 renvois, 87 l.)
- [`C_Philosophes/Francis_Bacon.md`](./C_Philosophes/Francis_Bacon.md) (9 renvois, 87 l.)
- [`C_Philosophes/Heraclite.md`](./C_Philosophes/Heraclite.md) (8 renvois, 87 l.)

---

## 2. Couverture œuvre ↔ penseur

Mesure sur disque (`python3 scripts/coverage_authors.py`) :
- **99 / 170 (58 %)** penseurs liés par au moins une fiche d'œuvre (`coverage_report.py`)
- **86 / 170 (50 %)** penseurs déclarés **auteurs** d'au moins une fiche d'œuvre (13 penseurs comptés uniquement par simple mention, 71 penseurs sans fiche d'œuvre liée)

**Priorité** : créer des fiches d'œuvres majeures dans `D_Oeuvres/<Titre_Court>_<Auteur>/` (selon [`D_Oeuvres/_TEMPLATE.md`](./D_Oeuvres/_TEMPLATE.md)), sourcées sur éditions primaires vérifiées et accompagnées de leurs liens retour vers les fiches penseurs.

---

## 3. Chantiers qualité & outillage ouverts

- **Collation sur textes primaires** : étendre la couverture des citations collationnées mot à mot dans `.collation/` (manifeste [`.collation/SOURCES.json`](./.collation/SOURCES.json), vérifié par `scripts/collation.py`).
- **Normalisation de la ligne `Auteur :`** : ajouter une ligne `Auteur : [[C_Philosophes/...]]` explicite aux fiches d'œuvre plus anciennes qui n'en disposent pas encore (ex. `Principes_connaissance_humaine_Berkeley`, `Discorsi_Galilee`).

---

## 4. Commandes de mesure

```bash
python3 scripts/quality_gate.py                  # porte globale du coffre
python3 scripts/rank_philosophes.py --max-lines 100  # fiches courtes par centralité
python3 scripts/coverage_authors.py              # couverture œuvre ↔ penseur (maillage vs auteur déclaré)
```
