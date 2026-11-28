# Déploiement en production

L'application est un serveur Node.js (Next.js) avec une base PostgreSQL et un **stockage persistant pour les médias** (`UPLOAD_DIR`). Deux options documentées : Docker Compose sur un VPS (recommandé, tout-en-un) ou une plateforme Node gérée.

## 1. Prérequis

- Nom de domaine pointant vers le serveur, certificat TLS (Caddy, Traefik ou Nginx + Let's Encrypt).
- PostgreSQL 14+ (fourni par `docker-compose.yml` ou service managé). **Sauvegardes quotidiennes** à prévoir.
- Un fournisseur d'e-mail : [Resend](https://resend.com) (clé API) ou un serveur SMTP. Domaine expéditeur authentifié (SPF, DKIM, DMARC) pour éviter les spams.

## 2. Variables d'environnement

Voir `.env.example` (toutes commentées). Indispensables en production :

| Variable | Valeur |
|---|---|
| `NEXT_PUBLIC_SITE_URL` | `https://www.esil-locations.com` (sans slash final) — utilisée au **build** (SEO, liens d'e-mails) |
| `DATABASE_URL` | Chaîne PostgreSQL |
| `AUTH_SECRET` | `openssl rand -base64 32` (différent du développement) |
| `AUTH_TRUST_HOST` | `true` derrière un proxy inverse |
| `EMAIL_PROVIDER` | `resend` ou `smtp` (+ `RESEND_API_KEY` ou `SMTP_*`) |
| `EMAIL_FROM` | `ESIL Locations <devis@votre-domaine>` (domaine vérifié) |
| `EMAIL_NOTIFICATION_TO` | Adresse recevant les demandes (modifiable aussi dans Réglages) |
| `UPLOAD_DIR` | Dossier persistant (volume) |
| `SEED_ADMIN_EMAIL` / `SEED_ADMIN_PASSWORD` | Premier administrateur (utilisé une seule fois par le seed) |

Ne jamais committer `.env`. Le proxy inverse doit transmettre `X-Forwarded-For` (limitation de débit par IP) et `X-Forwarded-Proto`.

## 3. Option A — VPS avec Docker Compose

```bash
git clone <dépôt> esil && cd esil
```

```bash
cp .env.example .env   # renseigner les valeurs ci-dessus + POSTGRES_PASSWORD
```

```bash
docker compose up -d --build
```

```bash
docker compose exec app npx tsx prisma/seed.ts
```

Le conteneur applique les migrations à chaque démarrage (`prisma migrate deploy`) puis lance `next start` sur `127.0.0.1:3000`. Placer devant un proxy TLS, par exemple Caddy :

```
www.esil-locations.com {
  reverse_proxy 127.0.0.1:3000
  request_body { max_size 32MB }
}
esil-locations.com {
  redir https://www.esil-locations.com{uri} permanent
}
```

Volumes : `pgdata` (base) et `media` (photos, fichiers d'import). Sauvegardes :

```bash
docker compose exec db pg_dump -U esil esil | gzip > backup-$(date +%F).sql.gz
```

```bash
docker run --rm -v esil_media:/data -v "$PWD":/backup alpine tar czf /backup/media-$(date +%F).tgz -C /data .
```

Mise à jour : `git pull && docker compose up -d --build`.

> L'image n'a pas pu être construite dans l'environnement de développement (pas de démon Docker) : faire un premier `docker compose up --build` de validation avant la mise en ligne.

## 4. Option B — Plateforme Node gérée (Render, Railway, Scalingo, Clever Cloud…)

- Build : `npm ci && npm run build` ; démarrage : `npx prisma migrate deploy && npm start`.
- Base PostgreSQL managée ; **disque persistant monté sur `UPLOAD_DIR`** (obligatoire : sans lui, les photos sont perdues à chaque déploiement).
- Les plateformes « serverless » sans disque persistant (Vercel, Netlify) nécessitent d'adapter `lib/services/media.ts` à un stockage objet (S3, R2) : non inclus dans cette version.

## 5. Mise en service (checklist)

1. Déployer, appliquer les migrations, lancer le seed.
2. Se connecter à `/admin`, **changer le mot de passe** (Mon compte), créer les comptes nominatifs, retirer `SEED_ADMIN_PASSWORD` de l'environnement.
3. **Réglages** : vérifier les coordonnées pré-remplies (issues de l'export WooCommerce), l'e-mail de notification, les informations légales, les réseaux sociaux.
4. **Contenus** : rédiger et valider les mentions légales, la politique de confidentialité et les CGL (décocher « à compléter ») ; relire l'accueil et la page À propos.
5. **Import WooCommerce** (voir [MIGRATION-WOOCOMMERCE.md](MIGRATION-WOOCOMMERCE.md)), puis téléchargement des photos **tant que l'ancien site est en ligne**.
6. Relire les brouillons, publier (action groupée « Publier ces produits »).
7. **Redirections** : coller le sitemap de l'ancien site dans le plan de correspondance, compléter les URLs sans correspondance.
8. Tester une demande de devis réelle et la réception des deux e-mails.
9. Basculer le DNS, soumettre `https://www.esil-locations.com/sitemap.xml` dans Google Search Console, surveiller les erreurs 404 et le compteur des redirections.

## 6. Exploitation

- Journaux : sortie standard du conteneur (`docker compose logs -f app`). Les adresses e-mail y sont masquées.
- Journal des actions du back-office : `/admin/journal`.
- Nettoyage : la table `RateLimit` se purge automatiquement ; les fichiers d'import CSV (`storage/imports`) peuvent être supprimés après validation.
- Dépendances : `npm audit` signale une alerte sur `effect`, dépendance de la CLI Prisma (outil de migration, non exposé au trafic web) ; à mettre à jour avec Prisma.
