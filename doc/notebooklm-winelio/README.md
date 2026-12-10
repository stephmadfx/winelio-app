# Kit NotebookLM — présentation vidéo Winelio en 11 slides

Ce dossier contient une source éditoriale et un prompt prêts à être utilisés dans NotebookLM pour créer une présentation vidéo grand public de Winelio.

## Fichiers à importer dans NotebookLM

Importer uniquement les sources suivantes pour cette génération :

1. `source-presentation-11-slides.md` — source de vérité du contenu et du conducteur.
2. `../../public/logo-color.png` — logo officiel pour les fonds clairs.
3. `../../public/logo-on-dark.png` — logo officiel pour les fonds sombres.
4. Les cinq images du dossier `assets/` — références visuelles issues de la vidéo promotionnelle existante.

Ne pas importer `doc/presentation-modele-economique.pdf` ni `doc/workflow-recommandation.md` pour cette vidéo : ces documents contiennent d'anciens pourcentages ou une ancienne version du parcours. Le fichier `source-presentation-11-slides.md` est la référence à utiliser.

## Réglages conseillés dans NotebookLM

1. Créer un nouveau notebook intitulé `Winelio — Présentation grand public`.
2. Ajouter les huit sources listées ci-dessus.
3. Dans **Studio**, choisir **Video Overview**, puis ouvrir la personnalisation.
4. Choisir le format **Explainer**.
5. Choisir la langue **Français**.
6. Choisir le style visuel **Custom** et coller le bloc « Style visuel personnalisé » de `prompt-video-overview.txt`.
7. Coller le bloc « Steering prompt » du même fichier dans les instructions de génération.
8. Générer la vidéo puis vérifier le logo, les montants, les huit étapes et le nombre de slides.

NotebookLM peut parfois ajuster automatiquement le nombre d'écrans d'une Video Overview. Le conducteur numéroté et le prompt demandent explicitement 11 slides afin de maximiser le respect de ce format.

## Contrôles avant diffusion publique

- La vidéo comporte exactement 11 séquences visuelles.
- Le logo n'est ni redessiné, ni déformé, ni recoloré.
- Aucun chiffre d'audience, témoignage, résultat client ou revenu n'a été inventé.
- Aucun pourcentage ni aucune répartition interne de la commission n'est montré.
- L'exemple immobilier affiche uniquement `6 000 € d'honoraires → 360 € pour le recommandeur`.
- Les gains ne sont jamais présentés comme automatiques ou garantis.
- L'inscription est présentée comme accessible par invitation ou code parrain valide.
- La conclusion affiche : `Recommandez. Connectez. Gagnez.`
