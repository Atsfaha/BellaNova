# Base de données BELLA NOVA (Supabase)

## Contenu

| Fichier | Rôle |
| --- | --- |
| `migrations/…0100_schema.sql` | 35 tables : clients, catalogue, variantes, stock, promotions, codes promo, livraison, commandes, retours, remboursements, newsletter, contenus, réglages, journal |
| `migrations/…0200_functions.sql` | Fonctions serveur : stock, paiement, annulation, retours, newsletter, RGPD, limitation des requêtes, journal admin |
| `migrations/…0300_security.sql` | Règles de sécurité RLS : qui peut lire et modifier quoi |
| `migrations/…0400_storage.sql` | Espaces de stockage des photos (`product-images`, `site-images`) |
| `seed.sql` | Données de départ : catégories, livraison (4,90 €, offerte dès 60 €), réglages. Aucun produit |
| `tests/permissions_test.sql` | 33 vérifications de sécurité et de stock |

## Rôles

| Rôle | Peut |
| --- | --- |
| Visiteur | Voir le catalogue et les contenus publiés, s'inscrire à la newsletter |
| Client (`customer`) | + gérer son profil, ses adresses, favoris, panier ; voir ses commandes ; demander un retour ; exporter ses données |
| Équipe (`staff`) | + gérer catalogue, stocks, photos, commandes, livraisons, retours, newsletter, contenus |
| Administrateur (`admin`) | + réglages généraux, rôles, journal des actions |
| Serveur (`service_role`) | Création des commandes et confirmation des paiements Stripe. Clé jamais exposée au navigateur |

Règles importantes : un prix ou un stock ne peut jamais être modifié depuis le navigateur d'un client ;
le stock ne descend jamais sous zéro ; un webhook reçu deux fois ne décompte le stock qu'une fois ;
une annulation remet exactement en stock ce qui avait été retiré.

## Installation sur Supabase (une seule fois)

1. Créer un projet sur [supabase.com](https://supabase.com), région Europe (Paris ou Francfort).
2. Ouvrir **SQL Editor**, coller tout le contenu de `install.sql` (les 4 migrations + `seed.sql` réunis) et cliquer sur **Run**, une seule fois.
   (Ou, pour un développeur : `supabase link` puis `supabase db push`.)
3. **Authentication › Providers › Email** : activer, avec confirmation de l'adresse e-mail.
4. **Authentication › URL Configuration** : mettre l'adresse du site (ex. `https://bellanovaa.netlify.app`) dans *Site URL*,
   et ajouter dans *Redirect URLs* : `https://bellanovaa.netlify.app/**` (et `http://localhost:5173/**` pour un développeur).
   Ces adresses servent aux liens de confirmation d'inscription et de mot de passe oublié.
   Dans **Authentication › Providers › Email**, régler la longueur minimale du mot de passe sur 8.
5. **Project Settings › API** : copier l'URL et la clé `anon public` dans Netlify (variables `VITE_SUPABASE_URL` et `VITE_SUPABASE_ANON_KEY`), et la clé `service_role` dans `SUPABASE_SERVICE_ROLE_KEY` (Netlify uniquement).

## Mises à jour de la base

Chaque nouvelle migration (fichier `migrations/` plus récent que votre dernière installation) se colle
de la même façon dans **SQL Editor**. Elles peuvent être relancées sans risque.

| Fichier | Contenu |
| --- | --- |
| `…0500_site_public.sql` | Sous-catégories du menu, formulaire de contact, limitation anti-abus de la newsletter |
| `…0600_back_office.sql` | Historique du stock de départ créé depuis le back-office |

`install.sql` réunit toujours toutes les migrations + `seed.sql`, pour une base neuve.

## Créer le premier administrateur

1. Créer votre compte normalement sur le site (ou dans **Authentication › Users › Add user**).
2. Dans **SQL Editor**, exécuter, avec votre adresse :

```sql
update public.profiles set role = 'admin'
where id = (select id from auth.users where email = 'votre-adresse@exemple.fr');
```

Ensuite, les autres rôles se donnent depuis le back-office. Par sécurité, un administrateur ne peut pas
retirer son propre rôle (pour ne jamais perdre l'accès).

## Sauvegardes

- Offre gratuite : **pas de sauvegarde automatique** et projet mis en pause après 1 semaine sans activité.
  Suffisant pour le développement uniquement.
- Avant l'ouverture : passer à l'offre **Pro** (sauvegardes quotidiennes gardées 7 jours).
- En complément, export manuel possible à tout moment : **Database › Backups**, ou `pg_dump` pour un développeur.

## RGPD

- Consentement newsletter enregistré avec son texte exact et sa date ; désinscription par lien unique.
- `export_my_data()` : le client télécharge toutes ses données depuis son compte.
- `anonymize_user()` : suppression du compte ; les commandes sont gardées 10 ans (obligation comptable)
  mais détachées de la personne.

## Tester en local (développeurs)

Avec un PostgreSQL 16 local : `npm run test:db` (applique les migrations sur une base jetable puis lance les tests).
Le fichier `tests/supabase_shim.sql` imite Supabase et ne doit jamais être exécuté sur le vrai projet.
