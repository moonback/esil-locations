# Migration WooCommerce et plan de redirections

## 1. Export analysé

L'export fourni par ESIL (`wc-product-export-28-11-2026`, 292 lignes) a été analysé et importé avec succès en environnement de développement :

| Constat | Traitement |
|---|---|
| 291 produits simples, 1 variation (#857, parent #791) | Variation ignorée (le parent est importé) |
| 2 lignes sans nom (« AUTO-DRAFT », #7021) | Ignorées et signalées |
| **Aucune référence (UGS vide)** | Champ référence laissé vide ; option « générer WC-ID » disponible ; à compléter si ESIL a des références internes |
| 285 tarifs normaux, 101 tarifs promotionnels, 5 produits (hors lignes ignorées) sans tarif | Tarifs repris tels quels (`Decimal`) ; sans tarif → « sur devis » |
| **Unité de tarif absente du CSV** (les fiches parlent de location « du vendredi au mardi », certaines de « location à la journée ») | Unité choisie à l'import (par défaut « / location »), modifiable par produit |
| 34 fiches mentionnent « Le tarif est HT » | Précision « Tarif HT » ajoutée automatiquement près du prix |
| Statuts : 242 publiés, 25 brouillons, 25 privés ; 14 masqués du catalogue | Import en brouillon par défaut ; statut d'origine conservé (`legacyStatus`) ; action groupée pour publier ceux qui étaient publics |
| Catégories hiérarchiques (`Sonorisation > Micro > Micro HF`), virgules échappées (`Vidéo Projecteur\, Tv & Mur de LED`) | Rattachement aux 7 catégories ESIL + sous-catégories recréées (71 catégories au total) |
| 952 photos, toutes sur `esil-locations.com` | Référencées « en attente », téléchargées ensuite (voir § 3) |
| Produits suggérés / ventes croisées (`id:191`) | 148 associations recréées |
| Descriptions : HTML WordPress, CSS inline, shortcodes `[embed]`, vidéos YouTube, liens vers `esil-location.com` (ancien domaine) | Assainies ; shortcodes convertis ; liens internes rendus relatifs (redirigés en 301) ; YouTube conservé |
| Lignes répétées dans de nombreuses fiches (adresse, horaires, slogans, conditions de livraison) | Détectées et proposées au retrait **au cas par cas** (non retirées par défaut, certaines contiennent des conditions commerciales) |
| Particularités du fichier : retours ligne échappés `\r\n` littéraux, en-têtes avec espaces insécables, CSS contenant des « ; » | Parseur dédié : séparateur détecté sur l'en-tête, en-têtes normalisés, export FR ou EN reconnu |

## 2. Correspondance des catégories

| WooCommerce | ESIL |
|---|---|
| Sonorisation (et sous-catégories) | Sonorisation |
| Jeux de Lumière (et sous-catégories) | Éclairage |
| Games (bornes d'arcade, flippers, simulateurs, air hockey…) | Jeux et bornes d'arcade |
| Décoration | Décoration événementielle |
| Pack Son & Lumière Karaoké | Packs et formules |
| Vidéo Projecteur / TV & Mur de LED, Structure, Tentes & Structures, Structure gonflable, Box Photo, Mobiliers, Ventes, Non classé | Autres équipements (en sous-catégories) |
| — | Jeux géants : aucune catégorie WooCommerce équivalente ; à alimenter par ESIL (ex. blocs Tetris, cube Mario) |

Chaque correspondance est modifiable dans l'écran de prévisualisation (ou « créer comme catégorie principale »). La catégorie principale d'un produit est la plus précise de ses catégories WooCommerce ; il apparaît aussi dans les catégories parentes.

## 3. Procédure en production

1. WordPress > Produits > **Exporter** (toutes les colonnes, tous les produits) — le fichier déjà fourni convient s'il n'y a pas eu de modification depuis.
2. Back-office > **Import WooCommerce** > téléverser le CSV. Rien n'est écrit à cette étape.
3. Prévisualisation : vérifier la correspondance des catégories, l'unité des tarifs, les blocs répétés à retirer, les lignes signalées. « Recalculer » après chaque changement d'option.
4. **Lancer l'import** (brouillons par défaut). Un rapport ligne par ligne est conservé.
5. **Télécharger les photos** (« Photos des produits importés ») tant que l'ancien site est en ligne, ou `npm run import:images` sur le serveur. Les photos sont vérifiées, converties en WebP, débarrassées de leurs métadonnées. Celles en échec restent listées et peuvent être relancées.
6. Relire les brouillons (filtres « sans tarif », « sans image »), puis « Publier ces produits ».

Un nouvel import du même fichier ne crée pas de doublon (détection par ID WooCommerce puis par référence) : choisir « ignorer » pour ne rien écraser ou « mettre à jour » pour actualiser depuis le CSV. Les noms identiques à des produits existants sont signalés comme doublons potentiels.

> **Droits sur les photos** : beaucoup de visuels proviennent vraisemblablement de catalogues fabricants. ESIL doit confirmer disposer des droits d'utilisation avant publication.

## 4. Plan de correspondance des URLs (SEO)

L'export WooCommerce ne contient pas les slugs ni les URLs. Les règles suivantes couvrent les cas connus ; la liste exhaustive se construit à partir du sitemap de l'ancien site.

| Ancienne URL | Nouvelle URL | Mécanisme |
|---|---|---|
| `/produit/<slug>/` | `/produit/<slug>` | Slug généré comme WordPress à partir du nom : **même URL**. Le slash final est retiré en une seule 301 |
| `/produit/<ancien-slug>/` (slug modifié dans WordPress) | `/produit/<slug-actuel>` | 301 via `legacySlug`, ou via le plan de correspondance |
| `/categorie-produit/<parent>/<enfant>/` | `/catalogue/<enfant>` | 301 automatique (segment le plus précis reconnu) |
| `/type-materiel/<…>/` (ancien domaine `esil-location.com`, liens des descriptions) | `/catalogue/<catégorie>` | 301 automatique |
| `/boutique/`, `/shop/`, `/boutique/page/N/` | `/catalogue[?page=N]` | 301 (configuration) |
| `/panier/` | `/panier` | Identique |
| `/cart/`, `/mon-compte/`, `/nous-contacter/` | `/panier`, `/contact`, `/contact` | 301 (seed) |
| `/wp-content/uploads/…` | `/media/…` (image importée) | 301 automatique |
| `/product/<slug>`, `/wp-login.php`, `/wp-admin/…`, `/feed` | équivalents | 301 (configuration) |
| Changement de slug dans le back-office | nouvelle URL | 301 créée automatiquement, sans chaîne |

Outil **Redirections SEO > Plan de correspondance** : coller le contenu de `https://esil-locations.com/sitemap_index.xml` (et des sitemaps produits, catégories, pages) ou une liste d'URLs. Chaque URL reçoit une proposition (produit, catégorie, page, ou « à définir »), modifiable avant création des 301. Un import CSV `ancienne,nouvelle` est aussi disponible. Le compteur d'utilisation de chaque redirection permet de suivre le trafic hérité après la bascule.

L'environnement de développement n'a pas pu accéder à `esil-locations.com` (réseau restreint) : ce plan doit donc être finalisé avec le sitemap réel.
