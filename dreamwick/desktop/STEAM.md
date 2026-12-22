# Publier Dreamwick sur Steam

La version Steam est le même jeu que la version web, dans sa propre fenêtre (Electron). Les règles de Valve ci-dessous viennent d'une recherche web de décembre 2026 (pour l'IA, d'articles de presse) : relisez les pages officielles avant de publier.

## Construire

Il faut Node.js 22 ou plus récent.

```bash
npm install
```

```bash
npm run build
```

Résultat : `dist/win32/Dreamwick.exe` et `dist/linux/Dreamwick`. Pour essayer sans construire : `npm start`.

## Envoyer sur Steam

1. Ouvrez un compte sur [Steam Direct](https://partner.steamgames.com/steamdirect). Les frais sont de 100 $ par jeu, récupérables à partir de 1 000 $ de revenus.
2. Créez l'application et deux dépôts (Windows, Linux). Reportez les trois numéros dans `steam/app_build.vdf`.
3. Options de lancement : `Dreamwick.exe` pour Windows, `Dreamwick` pour Linux.
4. Avec le [SDK Steamworks](https://partner.steamgames.com/doc/sdk/uploading), lancez depuis ce dossier :

```bash
steamcmd +login VOTRE_COMPTE +run_app_build "$PWD/steam/app_build.vdf" +quit
```

5. Dans Steamworks, activez la nouvelle version sur une branche de test, installez-la depuis Steam, puis passez-la en public.

**Steam Cloud (Auto-Cloud)**, motif `*.json` :

| Système | Racine | Sous-dossier |
|---|---|---|
| Windows | `WinAppDataRoaming` | `Dreamwick/saves` |
| Linux | `LinuxHome` | `.config/Dreamwick/saves` |

## Délais

- 30 jours minimum entre le paiement et la sortie ([source](https://partner.steamgames.com/doc/gettingstarted/onboarding)).
- Page « Prochainement » visible au moins deux semaines.
- Validation de la page, puis du jeu : 3 à 5 jours ouvrés chacune en général, prévoir au moins 7 ([source](https://partner.steamgames.com/doc/store/review_process)).

## Contenu généré par IA

Le questionnaire de Steam demande de déclarer le contenu généré par IA **que le joueur voit ou entend**. Le code, mais aussi les textes, textures, modèles et musiques de ce jeu ont été produits avec Claude. Déclarez-le comme contenu « pré-généré ». Rien n'est généré pendant la partie.

## Reste à faire avant une vraie sortie

- **Du contenu.** Il y a un quartier sur trois et une classe sur deux. C'est une bonne base de démo, pas encore un jeu complet.
- **Tests sur de vraies machines.** Un PC Windows, un Steam Deck, une vraie manette.
- **Images de boutique.** Capsules (en-tête 920 x 430, petite 462 x 174, et autres), captures 1920 x 1080, bande-annonce. Tailles exactes : [guide de Valve](https://partner.steamgames.com/doc/store/assets/standard).
- **Succès Steam.** Non branchés : il faut d'abord un App ID.
- **Le nom.** Vérifiez que « Dreamwick » est libre sur Steam et comme marque.
