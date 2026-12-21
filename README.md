# BELLA NOVA – boutique en ligne

Site de la boutique multimarque BELLA NOVA (femme, homme, enfant).
Site actuel : https://bellanovaa.netlify.app/

## Où en est le projet

Le site est pour l'instant un **aperçu** : les produits, marques et photos sont des exemples, et aucun
paiement réel n'est effectué. Le backend (Supabase + Stripe) est construit étape par étape :

1. Remise en ordre du code, sans changement visible ✅
2. Base de données Supabase (tables, sécurité RLS, rôles) ✅ — voir [supabase/README.md](supabase/README.md)
3. Branchement du site public (catalogue, comptes, newsletter…) ✅
4. Back-office d'administration ✅ — adresse : `/admin/`
5. Commande et paiement Stripe en mode test ✅ (à activer avec les clés, voir plus bas)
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
| `admin/index.html`, `src/admin/` | Back-office : tableau de bord, produits, stocks, photos, commandes, clients, newsletter, contenus, réglages |
| `netlify/functions/` | Fonctions serveur : paiement (`/api/checkout`), webhook Stripe, remboursements et e-mails (`/api/admin/order`), suppression de compte |
| `netlify/lib/` | Code partagé des fonctions : calcul de session Stripe, e-mails, traitement des événements |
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

## Mise en ligne automatique

Chaque modification fusionnée dans la branche publiée `import/site-actuel` lance le workflow
« Mise en ligne » (`.github/workflows/deploy.yml`) : tests, puis nouvelles migrations SQL appliquées à
Supabase, puis déploiement Netlify. Secrets à saisir une fois dans GitHub › Settings › Secrets and
variables › Actions :

| Secret | Où le trouver |
| --- | --- |
| `SUPABASE_ACCESS_TOKEN` | supabase.com › Account › Access Tokens › Generate new token |
| `SUPABASE_DB_PASSWORD` | Mot de passe de la base choisi à la création du projet (Project Settings › Database pour le réinitialiser) |
| `NETLIFY_BUILD_HOOK` | Netlify › Site configuration › Build & deploy › Build hooks › Add build hook (branche `import/site-actuel`) |

### Auteur des modifications

Le forfait gratuit de Netlify ne publie que les modifications d'un seul contributeur sur un dépôt privé.
Les modifications faites par Claude sont donc enregistrées au nom du compte GitHub de la propriétaire
(la mention de Claude reste dans le message de chaque modification).

## Secrets

Aucune clé secrète ne doit être enregistrée dans ce dépôt. Les fichiers `.env` sont ignorés par Git.
La liste des variables nécessaires est dans [.env.example](.env.example).
Les clés seront saisies dans Netlify (Site configuration › Environment variables).

## Back-office (administration)

Adresse : `https://<votre-site>/admin/`. Seuls les comptes au rôle **Équipe** ou **Administrateur** y accèdent
(voir [supabase/README.md](supabase/README.md) pour créer le premier administrateur).

| Rubrique | Ce que l'on y fait |
| --- | --- |
| Tableau de bord | Commandes à préparer, ventes du mois, stocks bas, retours, messages, abonnés |
| Commandes | Détail, passage en préparation / expédiée / livrée, numéro de suivi, annulation (stock remis en vente) |
| Retours | Demandes de rétractation des clientes et leur suivi |
| Promotions, Codes promo | Remises en % programmées, codes avec plafond d'utilisation |
| Produits | Fiche, prix, prix barré, tailles et couleurs, stock (historique), photos, publication, collections |
| Catégories, Marques, Collections | Organisation du catalogue, ordre d'affichage |
| Livraison | Tarifs (dont seuil de livraison offerte), transporteurs (lien de suivi), zones |
| Clients, Newsletter, Messages | Comptes et rôles, abonnés (export CSV, désinscription, effacement), messages du formulaire |
| Contenus | Pages, FAQ, bannières, liens, textes FR / EN |
| Réglages | Boutique, mode aperçu, contact, mentions légales, TVA, réseaux sociaux, e-mails |
| Journal | Qui a modifié quoi et quand |

Tout ce qui est enregistré apparaît sur le site public au prochain chargement de page, sans toucher au code.

## Paiement Stripe et e-mails

**Fonctionnement.** Le navigateur n'envoie que les articles choisis (identifiant de variante et quantité).
La base recalcule tout (`checkout_quote`) : prix avec promotions, code promo, frais de port et seuil de
livraison offerte, stock. La commande est créée « en attente de paiement », puis la cliente paie sur la page
sécurisée de Stripe (aucune donnée bancaire ne passe par le site). Stripe prévient le site par webhook :
la signature est vérifiée, le montant comparé au total, puis la commande passe « payée » et le stock est
retiré une seule fois. Sans paiement sous 30 minutes, la commande est annulée automatiquement.
Les articles d'exemple ne peuvent jamais être achetés.

**Activer le mode test (à faire une fois) :**

1. Stripe › mode test › Développeurs › Clés API : copier la clé secrète `sk_test_…`.
2. Netlify › Site configuration › Environment variables : ajouter `STRIPE_SECRET_KEY` (la clé `sk_test_…`)
   et `SUPABASE_SERVICE_ROLE_KEY` (Supabase › Project Settings › API Keys › clé secrète `sb_secret_…`).
3. Stripe › Développeurs › Webhooks › Ajouter une destination : URL `https://<votre-site>/api/stripe-webhook`,
   événements `checkout.session.completed`, `checkout.session.async_payment_succeeded`,
   `checkout.session.async_payment_failed`, `checkout.session.expired`, `charge.refunded`,
   `refund.created`, `refund.updated`. Copier le secret de signature `whsec_…` dans la variable
   `STRIPE_WEBHOOK_SECRET` de Netlify, puis redéployer.
4. Tester avec la carte `4242 4242 4242 4242`, une date future et n'importe quel code.

Tant que `STRIPE_SECRET_KEY` est vide, la page de commande l'indique et aucune commande ne peut être passée.
Le passage en paiement réel se fera plus tard en remplaçant les clés test par les clés `sk_live_…`.

**E-mails (Resend).** Créer un compte Resend, vérifier le nom de domaine de la boutique (Resend › Domains), créer une clé API et la saisir dans la variable Netlify `EMAIL_API_KEY` (Brevo reste possible avec `EMAIL_PROVIDER=brevo`) ; l'expéditeur et l'adresse
qui reçoit les nouvelles commandes se règlent dans le back-office (Réglages › E-mails). E-mails envoyés :
confirmation de commande, expédition avec lien de suivi, changement de statut, alerte nouvelle commande.
Sans fournisseur configuré, rien n'est envoyé et l'historique de la commande l'indique.

**Remboursements.** Dans le back-office, fiche commande › Paiement et remboursement (comptes administrateur) :
remboursement total ou partiel via Stripe. Un remboursement fait directement dans Stripe est aussi repris.

## Tests

```bash
npm test          # catalogue, session Stripe, webhook, signature, e-mails (16 tests)
npm run test:db   # 53 vérifications de sécurité, de stock, de paiement et de remboursement (PostgreSQL 16 local)
npm run build     # build de production
```
