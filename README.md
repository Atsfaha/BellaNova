# BELLA NOVA – boutique en ligne

Site de la boutique multimarque BELLA NOVA (femme, homme, enfant).
Site actuel : https://bellanovaa.netlify.app/

## Où en est le projet

Le site est pour l'instant un **aperçu** : les produits, marques et photos sont des exemples, et aucun
paiement réel n'est effectué. Le backend (Supabase + Stripe) est construit étape par étape :

1. Remise en ordre du code, sans changement visible ✅
2. Base de données Supabase (tables, sécurité RLS, rôles) ✅ — voir [supabase/README.md](supabase/README.md)
3. Branchement du site public (catalogue, comptes, newsletter…) ✅
4. Back-office d'administration
5. Commande et paiement Stripe en mode test
6. Tests, sécurité, documentation complète

## Organisation des fichiers

| Fichier | Contenu |
| --- | --- |
| `index.html` | Structure de la page (en-tête, pied de page, panneaux) |
| `src/styles/main.css` | Tout le style : couleurs, typographies, mise en page |
| `src/main.js` | Connexion à Supabase : catalogue, comptes clients, favoris, panier, newsletter, contact |
| `src/catalog.js` | Conversion des produits de la base pour l'affichage (testée par `npm test`) |
| `src/config.js` | Adresse et clé publique Supabase (publiques par nature, jamais de clé secrète) |
| `public/js/app.js` | Pages, panier, compte, commande test ; catalogue d'exemple tant qu'aucun produit n'est publié |
| `public/js/i18n.js` | Traductions anglaises (le français reste la langue par défaut) |
| `public/photos/` | Photos des produits et des bannières |
| `netlify.toml` | Réglages de déploiement Netlify et en-têtes de sécurité |
| `.github/workflows/ci.yml` | Vérification automatique du build à chaque envoi sur GitHub |

## Lancer le site sur un ordinateur (développeurs)

Il faut Node.js 20 ou plus récent.

```bash
npm install
npm run dev      # site de travail sur http://localhost:5173
npm run build    # version de production dans le dossier dist/
```

## Déploiement Netlify

Netlify lit `netlify.toml` : commande `npm run build`, dossier publié `dist`.
Pour que chaque modification validée sur GitHub soit publiée automatiquement, relier le site
Netlify au dépôt : Netlify › Site configuration › Build & deploy › Link repository › GitHub › `Atsfaha/BellaNova`,
puis choisir la branche principale.

## Secrets

Aucune clé secrète ne doit être enregistrée dans ce dépôt. Les fichiers `.env` sont ignorés par Git.
La liste des variables nécessaires est dans [.env.example](.env.example).
Les clés seront saisies dans Netlify (Site configuration › Environment variables).
