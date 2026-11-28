# Roadmap — de la demande de devis à l'e-commerce de location

Ce document décrit le chemin entre le site actuel (catalogue + panier + **demande de devis**) et une vraie boutique de location : le client choisit ses dates, voit la disponibilité réelle, paie en ligne et reçoit son contrat, pendant qu'ESIL pilote stock, livraisons et retours depuis le back-office.

> Les estimations sont données en **semaines de développement pour une personne**, hors attente des éléments à fournir par ESIL. Elles servent à ordonner, pas à facturer.

---

## 0. Point de départ (existant)

| Domaine | Déjà en place |
|---|---|
| Catalogue | Catégories arborescentes, produits (statut, prix, prix promo, unité de prix, caution, `stockQuantity` indicatif), images, produits liés, recherche, filtres, tri |
| Panier | Panier persistant côté navigateur, prix resynchronisés côté serveur, estimation |
| Conversion | Formulaire de devis (dates d'événement, adresse, consentement, anti-robot), page de confirmation, e-mails |
| Back-office | Produits, catégories, devis (statuts, historique, notes, assignation), messages, contenus/pages légales, réglages, utilisateurs et rôles, journal d'audit, import WooCommerce, redirections SEO |
| Technique | Next.js 16, Prisma 7 / PostgreSQL, Auth.js, Zod, tests Vitest + Playwright, Docker |

**Ce qui manque pour parler d'e-commerce de location** : la notion de **réservation datée** (le stock n'est jamais décrémenté), le **paiement**, le **compte client**, les **documents contractuels** (contrat, facture) et la **logistique** (livraison, retour, état du matériel).

### Principe directeur

On garde le **devis comme filet de sécurité** : tout ce qui ne peut pas être vendu automatiquement (produit sans prix, gros événement, zone hors grille, matériel nécessitant un technicien) bascule vers une demande de devis. Le paiement en ligne s'ajoute au parcours, il ne le remplace pas.

---

## 1. Décisions à prendre avec ESIL avant de coder

Ces réponses conditionnent le modèle de données. Sans elles, les phases 2 à 4 restent bloquées.

| # | Question | Impact |
|---|---|---|
| D1 | Unité de location de référence : journée, week-end, événement ? Tarifs dégressifs (2 j, 3 j, semaine) ? | Moteur de prix |
| D2 | Les clients sont-ils surtout **particuliers** (TTC) ou **professionnels** (HT, paiement à 30 j, bon de commande) ? | Affichage des prix, facturation, paiement différé |
| D3 | Le stock est-il suivi **par quantité** (10 enceintes identiques) ou **par unité** (n° de série, état propre à chaque pièce) ? | Modèle `StockUnit` ou non |
| D4 | Délai de préparation et de nettoyage entre deux locations (tampon en jours) ? | Calcul de disponibilité |
| D5 | Retrait en dépôt (Limay) et/ou livraison ? Grille de livraison : par zone, par km, forfait ? Installation/technicien facturé ? | Frais de livraison, planning |
| D6 | Paiement : 100 % à la commande, acompte + solde, ou paiement à la remise ? | Intégration paiement |
| D7 | Caution : empreinte bancaire, chèque, ou service dédié (type Swikly) ? | Choix du prestataire |
| D8 | Politique d'annulation (délais, pourcentages retenus) | CGL, remboursements automatiques |
| D9 | Délai minimum de réservation (ex. J-2) et horizon maximum (ex. 12 mois) | Calendrier |
| D10 | Logiciel comptable existant / expert-comptable : quel export attend-il ? | Facturation, exports |

---

## 2. Phase 1 — Disponibilité et réservation datée (fondation)

**Objectif** : le site sait, pour chaque produit et chaque période, combien d'exemplaires sont libres. Aucun paiement encore : les demandes de devis réservent provisoirement le matériel.

**Estimation** : 3 à 4 semaines.

> **État (28/11/2026) — premier incrément livré** : modèle `Reservation` unique (devis, manuel, maintenance), contrôle transactionnel anti-surréservation, dates dans le panier synchronisées avec la demande de devis, disponibilité sur la fiche produit et dans le panier, section « Réservations et indisponibilités » sur la fiche produit du back-office.
> Choix provisoires en attendant les décisions : stock **par quantité** (D3), tampon **0 jour** (D4, constante `RESERVATION_BUFFER_DAYS`), un produit sans stock renseigné n'est pas contrôlé.
> Règle de statut : devis en attente → réservation en attente ; accepté → confirmée ; refusé → annulée ; clôturé → seules les confirmées restent. Réactiver un devis revérifie le stock.
> **Reste à faire** : calendrier visuel des jours complets, vue planning globale, blocage provisoire (« hold ») avec expiration — utile seulement avec le paiement (phase 4).

### Fonctionnalités

- Sélection des **dates de location** dès le panier (et non plus seulement au formulaire de devis) ; le panier entier partage une période.
- Affichage de la **disponibilité** sur la fiche produit (« 3 disponibles du 12 au 14 juin ») et d'un **calendrier** des jours complets.
- Ajout au panier limité à la quantité disponible ; revalidation au moment de la soumission.
- **Blocage provisoire** (« hold ») pendant le tunnel de commande, expirant automatiquement (ex. 20 min).
- Back-office : **planning** par produit (vue calendrier des réservations), saisie manuelle de réservations (téléphone, salon), **indisponibilités** (maintenance, perte, prêt).
- Les devis acceptés deviennent des réservations confirmées.

### Modèle de données

- `Reservation` : produit, quantité, `startAt`, `endAt`, `bufferBefore/After`, statut (`HOLD`, `PENDING`, `CONFIRMED`, `CANCELLED`, `RETURNED`), origine (commande, devis, manuel), expiration du hold.
- `StockAdjustment` / `Unavailability` : produit, quantité, période, motif.
- `Product.stockQuantity` devient **obligatoire** pour les produits réservables ; ajout de `isBookable` (sinon : devis uniquement).
- Option D3 : `StockUnit` (n° de série, état, date d'achat) si le suivi unitaire est retenu.

### Points techniques

- Disponibilité = stock − somme des réservations actives qui **chevauchent** la période élargie des tampons. Requête unique indexée sur (`productId`, `startAt`, `endAt`).
- **Concurrence** : verrouiller la ligne produit (`SELECT … FOR UPDATE`) dans la transaction qui crée la réservation, pour empêcher deux clients de prendre le dernier exemplaire.
- Tâche planifiée qui libère les holds expirés (cron du conteneur ou route protégée appelée par le planificateur de l'hébergeur).
- Fuseau horaire unique `Europe/Paris` pour tous les calculs de dates.

### Critères d'acceptation

- Deux commandes simultanées sur le dernier exemplaire : une seule aboutit (test d'intégration).
- Un produit en maintenance du 1er au 5 n'est pas réservable sur cette période.
- Le planning back-office reflète les devis acceptés et les saisies manuelles.

---

## 3. Phase 2 — Moteur de prix et frais

**Objectif** : calculer côté serveur un total exact et opposable, sans intervention humaine, pour tout panier réservable.

**Estimation** : 2 semaines.

> **État (28/11/2026) — premier incrément livré** : le montant tient compte de la **durée** (jours bornes incluses × unité de prix du produit). Le calcul est fait dans le panier et refait côté serveur à partir des dates de la demande. Les unités facturées sont figées sur chaque ligne de devis (`QuoteItem.rentalUnits`). Le récapitulatif affiche la durée, l'estimation TTC, la **TVA incluse** et la **caution totale**.
> Choix provisoires en attendant les décisions : `PER_WEEK` = tranches de 7 jours ; `PER_WEEKEND` = tranches de 3 jours (D1) ; tarifs **TTC** avec un taux unique de 20 % (constante `VAT_RATE_BP`, D2) ; TVA calculée une seule fois sur le total ; le tampon de préparation (`RESERVATION_BUFFER_DAYS`) bloque le stock mais n'est pas facturé.
> ⚠ Les 225 produits importés de WooCommerce sont en unité `FLAT` et sans caution : la durée ne s'appliquera qu'une fois l'unité de prix et la caution renseignées dans le back-office.
> **Reste à faire** : grilles dégressives (`PricingRule`, D1) ; livraison par zone (`DeliveryZone`, D5 ; en attendant, la livraison est chiffrée dans le devis) ; `Product.vatRate` et affichage HT pour les professionnels (D2) ; codes promo (leur comptage n'a de sens qu'avec `Order`, phase 3) ; packs (impact sur le calcul de disponibilité) ; acompte (D6).

### Fonctionnalités

- Prix selon la **durée** (D1) : grilles dégressives par produit ou par catégorie.
- **Frais de livraison / reprise** selon la zone ou la distance (D5) ; retrait en dépôt gratuit ; frais d'installation optionnels.
- **Caution** totale affichée (somme des `depositAmount`).
- **TVA** : taux par produit (20 % par défaut), affichage TTC (particuliers) ou HT (professionnels) selon D2.
- **Codes promo** (montant / pourcentage, période de validité, nombre d'utilisations, minimum de commande).
- **Packs** (ex. « Pack soirée 100 personnes ») composés de plusieurs produits, avec prix propre, qui consomment le stock de chaque composant.
- Récapitulatif détaillé : lignes, durée, remises, livraison, TVA, total, acompte à payer maintenant, caution.

### Modèle de données

- `PricingRule` (produit ou catégorie, durée minimale, prix ou coefficient).
- `DeliveryZone` (codes postaux ou rayon, prix livraison, prix reprise, délai).
- `Coupon`, `CouponRedemption`.
- `Bundle`, `BundleItem`.
- `Product.vatRate`.

### Critères d'acceptation

- Le total recalculé côté serveur est la seule source de vérité ; un prix modifié dans le navigateur est ignoré (test).
- Tests unitaires couvrant chaque unité de prix, les tampons de durée, les arrondis au centime et la TVA.

---

## 4. Phase 3 — Comptes clients et tunnel de commande

**Objectif** : un client peut commander seul, de bout en bout, et retrouver ses commandes.

**Estimation** : 3 semaines.

> **État (28/11/2026) — premier incrément livré** : **espace client** (`/espace-client`) avec connexion par **lien magique**, qui vérifie l'adresse e-mail sans mot de passe. Le modèle `Customer` est séparé de `User`. Le lien est à usage unique (consommation atomique), expire après 15 minutes, et seule son empreinte SHA-256 est stockée. La connexion passe par un POST, pour que les messageries qui pré-ouvrent les liens ne les consomment pas. La session est **révocable** (`CustomerSession`, cookie `esil_client` distinct de la session de l'équipe, 30 jours). Débit limité par IP et par adresse ; même réponse que l'adresse soit connue ou non. Le client voit ses demandes de devis (statut, dates, lignes, estimation), rattachées par l'adresse vérifiée. Un test garantit qu'un client ne voit jamais les devis d'un autre.
> **Choix** : `Order` / `OrderItem` et le tunnel en étapes sont **reportés à la phase 4**. Une commande sans paiement possible bloquerait du stock sans pouvoir aboutir.
> **Reste à faire** : `Order` et tunnel (avec la phase 4) ; profil professionnel (SIRET, TVA intracommunautaire, D2) ; carnet d'adresses ; annulation (D8) ; « recommander à l'identique » ; e-mails J-2 et suivants (nécessitent la file de tâches) ; conversion devis → commande ; parcours E2E complet (dépend du paiement de test).

### Fonctionnalités

- **Compte client** : inscription, connexion par lien magique ou mot de passe, mot de passe oublié, vérification de l'e-mail. Commande possible **en invité** (compte créé ensuite en un clic).
- Profil particulier / professionnel (raison sociale, SIRET, n° TVA intracommunautaire, adresse de facturation distincte).
- Carnet d'**adresses** de livraison.
- Tunnel en étapes : panier → dates & livraison → coordonnées → récapitulatif & acceptation des CGL → paiement → confirmation.
- Espace client : commandes en cours et passées, statut, documents à télécharger, annulation selon D8, **recommander** à l'identique.
- E-mails transactionnels : confirmation, rappel J-2, consignes de retrait/livraison, retour constaté, caution libérée, facture.

### Modèle de données

- `Customer` (séparé de `User`, qui reste réservé à l'équipe), `Address`.
- `Order` (référence, client, période, mode de livraison, totaux figés, statut), `OrderItem` (prix figé au moment de la commande, comme `QuoteItem`).
- Statuts : `PENDING_PAYMENT` → `CONFIRMED` → `PREPARING` → `OUT` (livré/retiré) → `RETURNED` → `CLOSED`, plus `CANCELLED` / `REFUNDED`.
- `OrderStatusHistory` sur le modèle de `QuoteStatusHistory`.
- Lien `Quote` → `Order` : un devis accepté peut être **converti en commande** et envoyé au client avec un lien de paiement.

### Critères d'acceptation

- Parcours E2E Playwright complet : invité, dates, livraison, paiement de test, e-mail de confirmation, commande visible en back-office.
- Un client ne voit jamais les commandes d'un autre (test d'autorisation).

---

## 5. Phase 4 — Paiement et caution

**Objectif** : encaisser en ligne en toute conformité (DSP2 / 3-D Secure) et gérer la caution sans manipulation manuelle.

**Estimation** : 2 à 3 semaines.

### Fonctionnalités

- Prestataire recommandé : **Stripe** (carte, Apple Pay / Google Pay, virement SEPA pour les pros) ; alternative française : **Mollie**, **PayPlug** ou **Stancer**.
- Modes selon D6 : paiement total, **acompte + solde** (solde prélevé automatiquement à J-x via moyen de paiement enregistré), ou lien de paiement envoyé depuis le back-office.
- **Remboursements** partiels ou totaux depuis le back-office, selon la politique d'annulation.
- **Caution** (D7) :
  - l'empreinte bancaire classique n'est valable que quelques jours chez la plupart des prestataires (7 jours chez Stripe), insuffisant si la réservation est prise longtemps à l'avance : prévoir l'enregistrement du moyen de paiement puis une **pré-autorisation créée juste avant le départ** du matériel ;
  - ou un service spécialisé (type Swikly) ;
  - ou caution physique, simplement tracée dans la commande.
- **Webhooks** signés comme source de vérité du statut de paiement (jamais la seule redirection navigateur), traités de façon idempotente.
- Paiement à 30 jours / sur facture pour les clients professionnels validés (option D2).

### Modèle de données

- `Payment` (commande, type `DEPOSIT_DOWNPAYMENT` / `BALANCE` / `FULL` / `SECURITY_DEPOSIT`, montant, statut, identifiant prestataire, horodatages).
- `Refund`.
- `WebhookEvent` (identifiant d'événement unique, pour l'idempotence).

### Critères d'acceptation

- Rejouer un même webhook ne crée ni double paiement ni double réservation (test).
- Un paiement échoué libère le hold de stock.
- Aucune donnée de carte ne transite ni n'est stockée sur nos serveurs (paiement hébergé ou composants du prestataire).

---

## 6. Phase 5 — Documents : contrat, facture, conformité

**Objectif** : produire automatiquement des documents juridiquement valables.

**Estimation** : 2 semaines (+ validation juridique côté ESIL).

### Fonctionnalités

- **Devis PDF** et **bon de commande** générés depuis le back-office et envoyés au client.
- **Contrat de location** PDF (matériel, numéros de série si D3, période, caution, état au départ) avec **signature électronique** simple (case + horodatage + IP) ou via un prestataire (Yousign, DocuSign) si ESIL le souhaite.
- **Factures** : numérotation continue et sans trou, mentions obligatoires (SIRET, TVA, date de prestation, conditions de règlement, pénalités de retard, indemnité forfaitaire de 40 € pour les pros), **avoirs** pour les remboursements, facture d'acompte puis facture de solde.
- **Facturation électronique** : la réforme française impose la réception des factures électroniques à toutes les entreprises depuis le 1er septembre 2026 et l'émission aux PME et micro-entreprises à partir du 1er septembre 2027 (e-reporting pour les ventes aux particuliers). Prévoir l'export vers une **plateforme agréée** plutôt que de la réimplémenter.
- **Export comptable** (CSV / FEC selon D10) des ventes, encaissements et remboursements.

### Modèle de données

- `Invoice`, `InvoiceLine`, `CreditNote`, compteur de numérotation verrouillé en transaction.
- `Document` (type, commande, fichier, empreinte SHA-256, date de signature).

### Critères d'acceptation

- Impossible de supprimer ou modifier une facture émise ; toute correction passe par un avoir.
- Deux factures générées en parallèle n'ont jamais le même numéro (test).

---

## 7. Phase 6 — Logistique et opérations

**Objectif** : l'équipe prépare, livre, récupère et contrôle le matériel depuis le back-office, y compris sur mobile.

**Estimation** : 3 semaines.

### Fonctionnalités

- **Tableau du jour** : départs, retours, livraisons, retraits, matériel à préparer.
- **Bon de préparation** imprimable par commande (liste, emplacement, n° de série).
- **Planning des tournées** : créneaux de livraison choisis par le client, affectation à un véhicule / un livreur, ordre des arrêts, export vers une app GPS.
- **États des lieux** départ et retour sur mobile : check-list par produit, photos, signature du client, constat de casse ou de manque.
- **Facturation des dommages** et retenue sur caution depuis le constat, avec justificatifs.
- Statut de chaque unité : disponible, louée, en nettoyage, en réparation, hors service ; historique de maintenance.
- Retours en retard : alerte, relance automatique, frais de retard selon CGL.

### Modèle de données

- `DeliverySlot`, `Route`, `RouteStop`, `Vehicle`.
- `Inspection` (type départ/retour, commande, lignes, photos, signature), `DamageReport`.
- `MaintenanceLog` (si suivi unitaire).
- Nouveau rôle `LOGISTICS` dans la matrice de permissions.

### Critères d'acceptation

- Un état des lieux retour avec dommage déclenche une proposition de retenue de caution, validée par un humain.
- Le tableau du jour est utilisable sur un téléphone (test E2E en viewport mobile).

---

## 8. Phase 7 — Conversion, fidélisation, marketing

**Objectif** : augmenter le taux de commande et le panier moyen.

**Estimation** : 2 à 3 semaines, à découper selon les priorités.

- **Suggestions** au panier (« souvent loué avec ») à partir des produits liés et des commandes passées.
- **Avis clients** vérifiés (après retour du matériel), avec balisage `Review` en JSON-LD.
- **Galerie de réalisations** par type d'événement (mariage, anniversaire, entreprise).
- **Configurateur par événement** : nombre d'invités, type de salle → proposition de pack.
- **Liste d'attente** / alerte de disponibilité quand un produit est complet.
- **Relance de panier abandonné** (avec consentement).
- **Newsletter** (double opt-in) et segmentation particuliers / pros.
- **Comptes professionnels** : tarifs négociés, remise par client, multi-utilisateurs.
- **Programme de parrainage** ou remise de fidélité.
- **Cartes cadeaux** (option : impact comptable à valider).

---

## 9. Chantiers transverses (à mener en continu)

### Juridique et conformité

- **CGL** adaptées à la vente en ligne : réservation, paiement, caution, annulation, livraison, responsabilité, assurance, casse. À faire **valider par un juriste**, en particulier l'application ou non du droit de rétractation de 14 jours aux locations datées.
- Informations précontractuelles et case d'acceptation des CGL horodatée, conservée avec la commande.
- **Médiateur de la consommation** désigné et cité (obligatoire pour la vente aux particuliers).
- **RGPD** : registre des traitements, durées de conservation (comptes inactifs, devis, factures 10 ans), export et suppression du compte client, bandeau cookies si outils de mesure non exemptés.
- **Accessibilité** : viser le niveau RGAA / WCAG 2.2 AA sur le tunnel de commande ; vérifier l'assujettissement d'ESIL à l'European Accessibility Act (exemption possible des micro-entreprises).

### Sécurité

- Limitation de débit sur connexion, inscription, mot de passe oublié et création de commande.
- 2FA obligatoire pour les comptes administrateurs.
- Revue de sécurité avant l'ouverture du paiement (OWASP ASVS niveau 2 sur l'authentification et le paiement).
- Traiter les 3 vulnérabilités signalées par `npm audit` et activer Dependabot / Renovate.
- Secrets uniquement en variables d'environnement, rotation documentée.

### Infrastructure et fiabilité

- **Stockage des médias** sur stockage objet (S3, R2, Scaleway) : prérequis pour héberger sur une plateforme sans disque persistant.
- **Sauvegardes** PostgreSQL quotidiennes chiffrées, hors site, avec **test de restauration** trimestriel.
- **File de tâches** (pg-boss ou équivalent, sur la base existante) pour e-mails, PDF, holds expirés, prélèvements de solde, relances.
- **Supervision** : suivi des erreurs (Sentry ou équivalent), disponibilité, alerte sur échec de webhook ou de tâche.
- Environnement de **préproduction** avec le paiement en mode test, déployé à chaque fusion.
- CI : `npm run check` + tests d'intégration + E2E sur chaque PR.

### SEO et performance

- Conserver les redirections WooCommerce et le sitemap ; ajouter `Offer` / `availability` au JSON-LD produit une fois la disponibilité réelle connue.
- Pages d'atterrissage locales (« location sono Yvelines », « location borne arcade Mantes-la-Jolie ») si la zone d'intervention le justifie.
- Budget Core Web Vitals sur fiche produit et tunnel (LCP < 2,5 s, INP < 200 ms).

### Mesure

- Mesure d'audience respectueuse de la vie privée (Plausible, Matomo exempté de consentement).
- Entonnoir : visite → ajout au panier → choix des dates → paiement → commande.
- Tableau de bord back-office : chiffre d'affaires, taux d'occupation par produit, produits les plus refusés faute de stock, panier moyen, taux d'annulation.

---

## 10. Calendrier indicatif

| Ordre | Phase | Durée | Livrable visible |
|---|---|---|---|
| 0 | Décisions D1–D10, CGL, choix du prestataire de paiement | 1–2 sem. (ESIL) | Fiche de décisions validée |
| 1 | Disponibilité & réservations | 3–4 sem. | Calendrier de dispo, planning back-office |
| 2 | Moteur de prix & frais | 2 sem. | Total exact avec livraison et TVA |
| 3 | Comptes clients & tunnel | 3 sem. | Commande en invité ou connectée |
| 4 | Paiement & caution | 2–3 sem. | **Ouverture de la commande en ligne** (MVP) |
| 5 | Documents & facturation | 2 sem. | Contrat et factures automatiques |
| 6 | Logistique & opérations | 3 sem. | Tableau du jour, états des lieux mobiles |
| 7 | Conversion & fidélisation | 2–3 sem. | Avis, packs, relances |

**MVP commercial = phases 1 à 4** (≈ 10 à 12 semaines) : le client réserve et paie en ligne ; contrat et facture peuvent rester semi-manuels quelques semaines. Les phases 5 et 6 doivent suivre rapidement car la facturation manuelle et la logistique sur papier ne tiennent pas avec du volume.

Les chantiers transverses « sécurité » et « infrastructure » (sauvegardes, supervision, préproduction) doivent être **terminés avant l'ouverture du paiement**.

---

## 11. Indicateurs de réussite

| Indicateur | Cible à 6 mois après ouverture |
|---|---|
| Part des réservations payées en ligne (vs devis) | > 50 % sur les produits réservables |
| Taux de conversion visite → commande | à mesurer, puis +30 % |
| Surréservations (double location d'un même exemplaire) | 0 |
| Délai moyen de traitement d'un devis | < 24 h ouvrées |
| Litiges caution / dommages documentés par photo | 100 % |
| Disponibilité du site | > 99,5 % |
