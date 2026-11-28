# Architecture technique

## Organisation

```
src/
  app/
    (public)/            Site public (Server Components ; layout header/footer)
    admin/(auth)/        Connexion
    admin/(panel)/       Back-office (layout protégé, navigation filtrée par rôle)
    api/auth/            Handlers Auth.js
    media/[...path]      Service des médias téléversés
    categorie-produit/…  Redirections 301 des anciennes catégories WooCommerce
    wp-content/uploads/… Redirection des anciennes images vers les images importées
    sitemap.ts, robots.ts, opengraph-image.tsx
  components/            ui · layout · home · catalog · cart · quote · contact · admin · seo
  hooks/                 use-cart (store persistant), use-cart-sync (prix serveur)
  lib/
    actions/             Server Actions (public.ts ; admin/*.ts) — points d'entrée des mutations
    auth/                Auth.js, permissions (matrice), guards, mots de passe
    db/                  Client Prisma (paresseux, singleton)
    email/               Fournisseurs (console / Resend / SMTP) et gabarits
    security/            Assainissement HTML, jetons anti-robot, empreinte IP
    seo/                 Métadonnées, JSON-LD
    services/            Logique métier (catalogue, devis, médias, import, redirections…)
    validation/          Schémas Zod partagés client/serveur
  config/                Constantes métier (libellés, limites, unités de prix)
  types/                 Types de vues sérialisables, augmentation Auth.js
  proxy.ts               Protection /admin, redirections 301 en base, slash final WordPress
prisma/                  schema.prisma, migrations, seed.ts
scripts/                 import-woocommerce.ts, create-user.ts
tests/                   unit · integration · e2e · fixtures
```

Règle : les pages et composants n'accèdent pas directement à la base pour écrire ; toute mutation passe par une **Server Action** (`lib/actions`) qui vérifie la permission, valide avec **Zod**, appelle un **service** (`lib/services`) puis journalise (`AuditLog`).

## Modèle de données (Prisma)

| Entité | Rôle |
|---|---|
| `User` | Comptes du back-office (`ADMIN`, `EDITOR`), verrouillage après 5 échecs |
| `Category` | Arborescence (`parentId`), ordre, visibilité, SEO, `legacyId` / `legacySlug` / `legacyPath` |
| `Product` | Fiche, tarifs `Decimal` (normal, promo, `effectivePrice` calculé, caution), unité, statut, `legacyId`, `legacyStatus`, `searchText` normalisé |
| `ProductImage` | Galerie ordonnée ; `PENDING` / `READY` / `FAILED` pour l'import des photos |
| `ProductRelation` | Produits associés ordonnés |
| `Quote`, `QuoteItem` | Demande + lignes (instantané du nom, de la référence et du tarif au moment de la demande) |
| `QuoteStatusHistory`, `QuoteNote` | Historique des statuts (auteur, notification) et notes internes |
| `Reservation` | Occupation datée du stock (jours inclus) : lignes de devis (`QUOTE`, statut aligné sur celui du devis), saisies manuelles et maintenance. Les statuts `PENDING` et `CONFIRMED` bloquent le stock ; la création verrouille les lignes `Product` (`FOR UPDATE`) pour empêcher les surréservations concurrentes (`lib/services/availability.ts`) |
| `ContactMessage` | Messages du formulaire de contact |
| `SiteSettings` | Coordonnées, mentions, réseaux, contenus d'accueil et « à propos » (JSON validé par Zod) |
| `Page` | Pages éditoriales (mentions, confidentialité, CGL) avec indicateur « à valider » |
| `Redirect` | Redirections 301/302 administrables avec compteur |
| `ImportJob` | Imports WooCommerce : options, rapport ligne par ligne |
| `AuditLog`, `RateLimit` | Journal des actions, limitation de débit partagée entre instances |

Les montants sont des `Decimal` en base et des **centimes entiers** dans le code (`lib/utils/money.ts`) : aucune opération flottante. Le même calcul (`computeEstimate`) sert au panier (affichage) et au serveur (enregistrement).

## Flux d'une demande de devis

1. Le panier (`localStorage`, store `useSyncExternalStore`) ne contient que des identifiants, quantités et données d'affichage. Il est resynchronisé avec la base à l'ouverture du panier et du formulaire.
2. Le formulaire (React Hook Form) utilise **le même schéma Zod** que le serveur.
3. `submitQuoteAction` : limitation de débit (5 / 10 min / IP hachée) → validation Zod → pot de miel + jeton horodaté signé (HMAC, ≥ 2,5 s) → `createQuoteRequest`.
4. Le service relit les produits (publiés, catégorie visible, disponibles, stock), **recalcule les montants**, génère une référence unique `ESIL-AAMM-XXXXXX` (alphabet sans ambiguïté, nouvelle tentative en cas de collision), enregistre demande + lignes + historique dans une transaction et incrémente la popularité.
5. Notifications : e-mail interne (destinataire : réglage BO > `EMAIL_NOTIFICATION_TO` > e-mail public) et accusé de réception client. Un échec d'envoi n'annule pas la demande (journalisé).

## Sécurité

| Sujet | Mise en œuvre |
|---|---|
| Authentification | Auth.js v5 (Credentials, JWT 8 h), bcrypt (12 tours), temps constant si compte inconnu, verrouillage 15 min après 5 échecs, limitation par IP |
| Autorisations | Matrice `lib/auth/permissions.ts` ; chaque page (`requirePagePermission`) et chaque action (`requirePermission`) vérifie côté serveur, **le rôle est relu en base** à chaque requête (un compte désactivé perd l'accès immédiatement) ; le proxy n'est qu'une première barrière |
| CSRF | Server Actions : contrôle d'origine natif de Next.js ; Auth.js : jeton CSRF ; aucune route API mutative exposée |
| Validation / injections | Zod sur toutes les entrées ; Prisma (requêtes paramétrées) ; les deux requêtes SQL brutes utilisent des paramètres liés |
| XSS | React échappe le texte ; le HTML riche (descriptions, pages) est assaini par liste blanche (`sanitize-html`) à l'écriture **et** au rendu ; JSON-LD échappé ; e-mails échappés |
| Téléversements | Types MIME autorisés, taille maximale (`UPLOAD_MAX_MB`), décodage réel par `sharp`, ré-encodage WebP (supprime EXIF/GPS et charges cachées), noms aléatoires, chemins confinés, servis avec `nosniff` et CSP `sandbox` |
| Import d'images | Anti-SSRF : https uniquement, liste blanche d'hôtes, ports et identifiants refusés, redirections revérifiées, taille et durée bornées |
| En-têtes | CSP, `X-Frame-Options: DENY`, `nosniff`, `Referrer-Policy`, `Permissions-Policy`, HSTS (production), `noindex` + `no-store` sur `/admin` |
| Données personnelles | IP jamais stockée en clair (empreinte HMAC), adresses masquées dans les journaux, consentement horodaté, aucune donnée client exposée côté public (la page de confirmation n'affiche que la référence) |
| Secrets | Uniquement côté serveur (`.env`, jamais commité) ; seul `NEXT_PUBLIC_SITE_URL` est public |

Limite connue : la CSP autorise `'unsafe-inline'` pour les scripts d'amorçage de Next.js (pages statiques mises en cache, sans nonce). Une CSP à nonce est possible mais rendrait toutes les pages dynamiques.

## SEO

- Métadonnées dynamiques (`generateMetadata`), titres, descriptions, canonical, Open Graph / Twitter, image OG générée.
- `sitemap.xml` (produits avec images, catégories, pages) et `robots.txt`.
- JSON-LD : `LocalBusiness`, `WebSite` (recherche), `BreadcrumbList`, `Product` (offre `LeaseOut` seulement si un tarif existe), `ItemList` sur les catégories.
- Pages filtrées (recherche, prix) en `noindex`, pagination canonique.
- URLs produits identiques à WooCommerce (`/produit/<slug>`), redirections 301 pour tout le reste (voir migration).
- Images : `next/image` (AVIF/WebP, tailles adaptées, lazy loading), polices auto-hébergées par `next/font`.

## Performance

Server Components par défaut ; seuls les éléments interactifs sont des Client Components (panier, filtres, galerie, formulaires). Accueil, pages légales et fiches produits sont mis en cache (revalidation 5 min) et revalidés dès une modification dans le back-office. Index PostgreSQL sur les colonnes de filtre/tri (`status`, `categoryId`, `effectivePrice`, `quoteCount`, `name`).
