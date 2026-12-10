# Winelio — vérification DeepLinkNow sans fingerprinting

Dernière vérification : 22 octobre 2026.

## Résultat

La condition demandée n'est pas confirmée : aucune option publique de désactivation globale du fingerprinting n'a été trouvée dans le SDK React Native 1.3.0, ses SDK natifs examinés et la documentation consultée. L'intégration DeepLinkNow n'est donc pas activée ni ajoutée aux dépendances de Winelio.

Ce résultat concerne les interfaces publiques vérifiées. Aucun compte DeepLinkNow n'a été créé et les éventuels réglages privés du tableau de bord n'ont pas été inspectés. Ce n'est pas une affirmation d'impossibilité après modification du SDK ou évolution du service.

## Preuves

- Paquet npm publié examiné : `@deeplinknow/react-native@1.3.0`, téléchargé et lu dans un répertoire temporaire, sans installation ni exécution de scripts du paquet.
- `src/types.ts:39` expose seulement `force`, `minConfidence` et `useClipboard` pour la recherche différée. Aucun commutateur désactivant le fingerprinting.
- En l'absence du module natif, `src/index.ts:580` appelle `restMatch()` avant de filtrer les résultats par confiance : Expo Go ne constitue pas un mode sans fingerprinting.
- Source iOS examinée : commit `4bad6dc42356a2339ff985b818e7d04329489cfd`. Dans `DeepLinkNow.swift:352`, la chaîne essaie le presse-papiers puis appelle `fetchMatches(client)` si aucun lien valide n'est récupéré. Le filtre `minConfidence` intervient après cet appel, à la ligne 395.
- Source Android examinée : commit `1611ccd10d57c47aa866c14b49fe8e423c290344`. Dans `DeepLinkNow.kt:1081`, la chaîne essaie Play Install Referrer puis appelle `requestMatches()` à la ligne 1110. Le filtre de confiance intervient à la ligne 1116.
- Les fonctions de bas niveau, notamment `checkClipboard()` sur iOS, peuvent éviter l'appel de matching dans l'application si l'on n'appelle jamais la chaîne complète. Cela ne désactive pas la collecte sur les pages hébergées du fournisseur.
- La documentation iOS indique que la page d'arrivée conserve les caractéristiques du clic pour le matching : IP, classe d'appareil, version du système, taille d'écran, langue et fuseau horaire. Aucun réglage public de désactivation de cette collecte n'a été trouvé.

Augmenter `minConfidence`, filtrer `source === "fingerprint"` après réception ou mettre `enableLogs: false` ne désactive donc pas la collecte ni l'envoi utilisés par le matching.

Sources primaires :

- [Documentation React Native](https://deeplinknow.com/docs/react-native)
- [Documentation iOS : fonctionnement, presse-papiers et API de bas niveau](https://deeplinknow.com/docs/ios)
- [Types React Native, version 1.3.0](https://github.com/deeplinknow/dln-react-native/blob/v1.3.0/src/types.ts#L39-L46)
- [Chaîne iOS examinée](https://github.com/deeplinknow/dln-ios/blob/4bad6dc42356a2339ff985b818e7d04329489cfd/Sources/DeepLinkNow/DeepLinkNow.swift#L352-L400)
- [Chaîne Android examinée](https://github.com/deeplinknow/dln-android/blob/1611ccd10d57c47aa866c14b49fe8e423c290344/src/main/java/com/deeplinknow/DeepLinkNow.kt#L1081-L1127)

## Points d'intégration Winelio identifiés

La route mobile active `mobile/app/index.tsx` rend `WinelioWebAppScreen`. Le parcours principal est donc une WebView ; le composant natif de connexion n'est pas le point d'entrée à modifier seul.

- `mobile/src/features/webapp/webAppNavigation.ts` définit actuellement l'entrée `/auth/login`.
- `mobile/src/features/webapp/WinelioWebAppScreen.tsx` doit recevoir une destination d'inscription validée, au lancement et lors d'une invitation reçue pendant l'exécution.
- `mobile/app/_layout.tsx` et la configuration de liens iOS/Android devront acheminer les invitations vers cette WebView, sans router une URL arbitraire fournie par un service externe.
- `src/components/referral-buttons.tsx` produit déjà des invitations contenant `ref` et éventuellement `type=pro`.
- `src/app/auth/login/page.tsx` mémorise `ref`, vérifie le parrain et redirige vers la vidéo si elle n'a pas encore été regardée dans ce navigateur. Le stockage de Safari/Chrome n'est pas celui de la WebView : éviter de promettre que l'état de visionnage survit à l'installation.
- La validation serveur du code et les règles de parrainage restent obligatoires ; un code récupéré automatiquement doit seulement préremplir le parcours existant.

## Conditions de reprise

Avant une intégration DeepLinkNow sans fingerprinting, obtenir une méthode vérifiable pour empêcher la collecte et le matching, dans les SDK comme sur les pages d'arrivée. Contrôler aussi le comportement lorsque le collage est refusé ou qu'Install Referrer est absent.

Une autre architecture, sans ce service, serait possible : Install Referrer natif sur Android ; transmission explicite du lien par presse-papiers sur iPhone avec validation système éventuelle, ou nouveau clic sur l'invitation après installation. Cette alternative n'a pas été implémentée dans cette vérification conditionnelle.

## Vérifications à effectuer lors d'une future intégration

| Parcours | Résultat attendu |
| --- | --- |
| Première installation Android depuis Google Play | Code et type de compte récupérés, parrain vérifié côté serveur |
| Première installation iPhone, collage accepté | Code prérempli depuis un lien du domaine autorisé |
| Collage refusé, presse-papiers vide ou referrer absent | Aucun matching par empreinte, inscription non bloquée hors exigence de code valide, reprise par invitation |
| Application déjà installée ou déjà ouverte | Invitation acheminée vers le parcours existant sans perdre la session |
| Hors ligne puis relance | Reprise sans perte du code ni double attribution |
| Code invalide, lien tiers ou paramètres dupliqués | Rejet contrôlé, aucune attribution implicite |
| Compte déjà parrainé | Aucun remplacement du parrain existant |
| Trace réseau de la page et de l'application | Absence de collecte d'empreinte et d'appel de matching, même en cas d'échec |

## Limites de cette vérification

Inspection statique des sources et documentation publique uniquement. Aucun test réseau sur un compte réel, aucune installation sur téléphone, aucun build mobile, aucune publication et aucun envoi d'email. Seul ce dossier documentaire est ajouté au projet ; les modifications préexistantes sont conservées.
