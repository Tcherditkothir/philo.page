# Instructions pour les agents IA sur `auxtempspossibles/philo.page`

Avant toute modification dans ce dépôt, lire impérativement :

1. [`AGENTS.md`](../AGENTS.md) — contrat opérationnel complet (les 8 règles non négociables, structure obligatoire par type de fiche, maillage et bidirectionnalité).
2. [`VERIFICATION.md`](../VERIFICATION.md) — hiérarchie des sources, statut des citations et protocole de collation.
3. [`CONTRIBUTING.md`](../CONTRIBUTING.md) — flux Git (`Fork → branche → PR`, 1 PR = 1 sujet).

## Règles critiques à ne jamais violer

- **1 PR = 1 sujet** (un penseur, une œuvre, un concept ou une tâche technique ciblée). Ne jamais modifier `PLAN.md` dans une PR de contenu.
- **Zéro lien inventé, casse exacte** : vérifier chaque cible `[[Dossier/Fiche|Libellé]]` sur disque avant de l'écrire ; assurer les retours bidirectionnels hub → penseur.
- **Zéro citation inventée** : chaque bloc `>` doit porter un locus précis (`Bekker`, `Stephanus`, livre/§/p.) ou un statut explicite (`attesté`, `collationné`, `attribué`, `paraphrase`). Ne jamais écrire « collationné » sans entrée vérifiée dans `.collation/SOURCES.json`.
- **Sources obligatoires** : `## Sources` avec au moins **2 URLs HTTPS** vérifiables dont **≥ 1 source autoritaire** (SEP, IEP, Perseus, Internet Archive, Gallica, Wikisource proofread, Remacle, Britannica, Persée, Cairn, BnF, Wikidata, DOI, PhilPapers).
- **Rédaction publique propre** : aucun encart interne de gestion du coffre ni lien brut de dossier (`[../C_Philosophes/...]`).

## Validation obligatoire avant d'ouvrir la PR

```bash
python3 scripts/build_index.py                         # si une fiche a été créée ou renommée
python3 scripts/quality_gate.py                        # porte globale (9/9)
python3 scripts/quality_gate.py --changed --check-urls # porte stricte PR (schéma, sources, HTTP)
```

Si `site/` est modifié, vérifier également :

```bash
npm --prefix site run build
```

Lier l'issue résolue dans la description de la PR (`Closes #<numéro>`).
