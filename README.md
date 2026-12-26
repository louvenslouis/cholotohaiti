# CHOLOTO

## Abonnements

Le bouton **Publier** de l’éditeur du bot enregistre les plans dans `support_bot/config`. Le site charge les plans actifs via `https://ladministrateur.choloto.com/api/pricing` à l’ouverture, toutes les 60 secondes si la page est visible et au retour sur l’onglet. Le navigateur ne contacte pas Firebase. La réponse ne contient que le nom, la durée en mois et les montants HTG et USD en centimes. Une liste vide retire toutes les offres.

Le choix initial de la devise dépend de `https://ladministrateur.choloto.com/api/country` (HTG en Haïti, USD ailleurs), avec le fuseau horaire du navigateur en repli. Le choix manuel reste prioritaire.

Si le service ne répond pas à l’ouverture, le site essaie `pricing.json`. Une fois une réponse du service obtenue, elle reste prioritaire jusqu’au prochain chargement. GitHub Actions génère cette copie de secours par lecture du seul champ `plans` de Firestore à chaque publication. Le workflow vérifie aussi les tarifs environ toutes les 15 minutes et évite les redéploiements planifiés sans changement. Si Firestore est indisponible, le dernier déploiement reste en ligne.

## Pop-up VIP

Le pop-up et la miniature chargent le même visuel depuis `https://ladministrateur.choloto.com/api/vip-popup`. Dans **Paramètres → Pop-up de choloto.com**, choisir une image et la publier. Le fichier `vipjuin.jpeg` reste disponible en secours.

L’interrupteur de ce panneau pilote les deux affichages sans effacer l’image. La page vérifie `/api/vip-popup?settings` au chargement, au retour sur l’onglet, à la reconnexion et toutes les 60 secondes lorsqu’elle est visible. Elle attend la première confirmation d’activation avant de charger le visuel. Une désactivation ferme aussi le pop-up VIP déjà ouvert.

## Publication

GitHub Pages utilise GitHub Actions sur `main`. Le workflow déploie les fichiers publics, le domaine personnalisé et les deux fichiers publicitaires. Les fonctions du dashboard sont déployées séparément sur Cloudflare Pages.

Pour tester et générer une copie de développement avec Node.js 22, exécuter ces commandes à la racine du dépôt.

```sh
node --test tools/sync_pricing.test.mjs
node tools/sync_pricing.mjs pricing.json
```
