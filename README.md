# ESIL Locations

Plateforme de location de matériel et d'animations événementielles : site public (catalogue, fiches produits, sélection, demande de devis), back-office sécurisé et import du catalogue WooCommerce existant.

> Une demande de devis n'est jamais une réservation ferme. Aucun paiement en ligne dans cette version.

## Fonctionnalités

| Site public | Back-office (`/admin`) |
|---|---|
| Accueil administrable (hero, univers, produits phares, prestations, étapes, CTA) | Tableau de bord : compteurs, demandes en attente, statistiques mensuelles, alertes |
| Catalogue PostgreSQL : recherche instantanée (sans accents), filtres catégorie / tarif / disponibilité, tris, pagination | Produits : CRUD, publication groupée, tarifs (normal, promo, caution, unité), galerie (ordre, texte alternatif), produits associés, SEO |
| Pages catégories (sous-catégories, texte SEO, données structurées) | Catégories : arborescence, ordre, visibilité, slugs avec redirection 301 automatique |
| Fiches produits : galerie, tarif indicatif, quantité, produits associés, JSON-LD | Devis : recherche, filtres, détail, statuts + historique, notification client, notes internes, attribution |
| Sélection (panier) persistante, synchronisée avec les prix serveur | Messages de contact, contenus (accueil, à propos, pages légales), réglages, utilisateurs, journal |
| Demande de devis validée par Zod, anti-spam, accusé de réception | Import WooCommerce : prévisualisation, correspondance des catégories, doublons, rapport, photos |
| Contact, à propos, mentions légales, confidentialité, CGL | Redirections SEO : plan de correspondance automatique, import CSV, compteur |

## Stack

Next.js 16 (App Router, Server Components, Server Actions) · React 19 · TypeScript strict · Tailwind CSS 4 · PostgreSQL · Prisma 7 · Zod 4 · React Hook Form · Auth.js v5 · Lucide · Vitest · Playwright.

## Démarrage rapide (développement)

Prérequis : Node.js ≥ 20.9 (22 recommandé), PostgreSQL ≥ 14.

```bash
cp .env.example .env        # puis renseigner DATABASE_URL, AUTH_SECRET, SEED_ADMIN_*
```

```bash
npm install
```

```bash
npx prisma migrate deploy && npm run db:seed
```

```bash
npm run dev
```

Site : http://localhost:3000 — back-office : http://localhost:3000/admin (compte défini par `SEED_ADMIN_EMAIL` / `SEED_ADMIN_PASSWORD`).

Le seed crée le compte administrateur, les 7 catégories principales, les réglages (coordonnées relevées dans l'export WooCommerce, **à vérifier**) et les pages légales (**à compléter**). Il ne crée **aucun produit** : le catalogue provient de l'import WooCommerce (voir [docs/MIGRATION-WOOCOMMERCE.md](docs/MIGRATION-WOOCOMMERCE.md)).

En développement, les e-mails ne sont pas envoyés (`EMAIL_PROVIDER=console`) : ils sont journalisés (adresses masquées) et déposés dans `storage/outbox/` pour relecture.

## Scripts

| Commande | Rôle |
|---|---|
| `npm run dev` / `build` / `start` | Développement, build de production, serveur de production |
| `npm run typecheck` · `lint` | TypeScript strict · ESLint (règles Next.js, React Compiler, interdiction de `any`) |
| `npm test` | Tests unitaires + intégration (Vitest) |
| `npm run test:e2e` | Tests de bout en bout (Playwright, après `npm run build`) |
| `npm run db:migrate` · `db:deploy` · `db:seed` · `db:studio` | Prisma |
| `npm run import:woocommerce -- --file=export.csv [--execute]` | Import CLI (prévisualisation par défaut) |
| `npm run import:images` | Télécharge les photos en attente |
| `npm run user:create -- --email=… --name=… --role=ADMIN` | Crée un compte (mot de passe demandé de façon interactive) |

## Tests

- **Unitaires** (75) : validation des formulaires, calcul des estimations en centimes, panier, permissions, assainissement HTML, anti-SSRF, jetons anti-robot, parseur CSV et planification d'import (sur un extrait réel de l'export).
- **Intégration** (24, base `esil_test`) : création de devis (montants recalculés côté serveur), produits, catégories, import complet avec doublons, téléchargement d'images, permissions des actions serveur, limitation de débit.
- **E2E** (21, base `esil_e2e`, desktop + mobile) : parcours sélection → devis → confirmation, recherche, back-office, rôle éditeur, SEO, redirections 301.

```bash
createdb esil_test   # une fois ; la base E2E est créée automatiquement
```

```bash
npm test
```

```bash
npm run build && npm run test:e2e
```

Si Playwright ne trouve pas son navigateur : `npx playwright install chromium`, ou `PLAYWRIGHT_CHROMIUM_EXECUTABLE=/chemin/vers/chromium`.

## Documentation

- [Architecture technique](docs/ARCHITECTURE.md)
- [Déploiement en production](docs/DEPLOIEMENT.md)
- [Migration WooCommerce et plan de redirections](docs/MIGRATION-WOOCOMMERCE.md)
- [Éléments à fournir par ESIL](docs/ELEMENTS-A-FOURNIR.md)
- [Roadmap e-commerce de location](docs/ROADMAP.md)
