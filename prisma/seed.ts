/**
 * Données initiales — idempotent (peut être relancé sans dupliquer).
 * Aucun produit n'est créé : le catalogue provient de l'import WooCommerce.
 */
import "dotenv/config";
import { PrismaPg } from "@prisma/adapter-pg";
import bcrypt from "bcryptjs";
import { PrismaClient } from "../src/generated/prisma/client";

const prisma = new PrismaClient({ adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL as string }) });

const CATEGORIES = [
  { slug: "sonorisation", name: "Sonorisation", description: "Enceintes, caissons de basse, consoles de mixage, micros et platines pour sonoriser tous vos événements." },
  { slug: "eclairage", name: "Éclairage", description: "Projecteurs LED, lyres, lasers, machines à effets et jeux de lumière pour créer l'ambiance." },
  { slug: "jeux-et-bornes-darcade", name: "Jeux et bornes d'arcade", description: "Bornes d'arcade, flippers, simulateurs et jeux d'adresse pour animer vos soirées." },
  { slug: "decoration-evenementielle", name: "Décoration événementielle", description: "Décoration de salle et décoration lumineuse pour sublimer vos lieux de réception." },
  { slug: "jeux-geants", name: "Jeux géants", description: "Jeux grand format pour petits et grands." },
  { slug: "packs-et-formules", name: "Packs et formules", description: "Des ensembles prêts à l'emploi : son, lumière et karaoké réunis." },
  { slug: "autres-equipements", name: "Autres équipements", description: "Vidéo, écrans, structures, mobilier et équipements complémentaires." },
];

const PLACEHOLDER = (title: string) => `<p><strong>Contenu à compléter et à faire valider par ESIL Locations.</strong></p>
<p>Cette page « ${title} » a été créée automatiquement. Son contenu juridique doit être rédigé par ESIL (ou son conseil) puis enregistré depuis le back-office : <em>Contenus &gt; Pages</em>.</p>`;

const PAGES = [
  {
    slug: "mentions-legales",
    title: "Mentions légales",
    content: `${PLACEHOLDER("Mentions légales")}
<h2>Éditeur du site</h2><p>[À compléter : raison sociale, forme juridique, capital, adresse du siège, RCS/SIRET, numéro de TVA intracommunautaire, directeur de la publication, contact]</p>
<h2>Hébergement</h2><p>[À compléter : nom, adresse et téléphone de l'hébergeur]</p>
<h2>Propriété intellectuelle</h2><p>[À compléter]</p>`,
  },
  {
    slug: "politique-de-confidentialite",
    title: "Politique de confidentialité",
    content: `${PLACEHOLDER("Politique de confidentialité")}
<h2>Données collectées</h2><p>Le site collecte les données saisies dans les formulaires de demande de devis et de contact (identité, coordonnées, informations sur l'événement) afin de répondre aux demandes.</p>
<h2>Responsable du traitement, durées de conservation, droits des personnes</h2><p>[À compléter : responsable du traitement, base légale, durée de conservation, destinataires, modalités d'exercice des droits (accès, rectification, effacement, opposition), contact, réclamation auprès de la CNIL]</p>
<h2>Cookies</h2><p>Le site n'utilise que des cookies strictement nécessaires (session d'administration). [À compléter si des outils de mesure d'audience sont ajoutés]</p>`,
  },
  {
    slug: "conditions-generales-de-location",
    title: "Conditions générales de location",
    content: `${PLACEHOLDER("Conditions générales de location")}
<p>[À compléter : objet, demande de devis et formation du contrat, tarifs et paiement, caution, durée de location, livraison et retrait, installation, état du matériel, responsabilité et assurance, annulation, litiges]</p>`,
  },
];

async function main() {
  const email = process.env.SEED_ADMIN_EMAIL?.trim().toLowerCase();
  const password = process.env.SEED_ADMIN_PASSWORD;
  if (email && password) {
    const existing = await prisma.user.findUnique({ where: { email } });
    if (!existing) {
      if (password.length < 12) throw new Error("SEED_ADMIN_PASSWORD : 12 caractères minimum.");
      await prisma.user.create({
        data: { email, name: process.env.SEED_ADMIN_NAME || "Administrateur", role: "ADMIN", passwordHash: await bcrypt.hash(password, 12) },
      });
      console.log(`✔ Administrateur créé : ${email}`);
    } else {
      console.log(`• Administrateur déjà présent : ${email}`);
    }
  } else {
    console.warn("⚠ SEED_ADMIN_EMAIL / SEED_ADMIN_PASSWORD non définis : aucun compte créé (voir npm run user:create).");
  }

  for (const [index, c] of CATEGORIES.entries()) {
    await prisma.category.upsert({
      where: { slug: c.slug },
      update: {},
      create: { ...c, position: index * 10, isVisible: true },
    });
  }
  console.log(`✔ ${CATEGORIES.length} catégories principales`);

  // Coordonnées relevées dans les descriptions de l'export WooCommerce fourni par ESIL : à vérifier.
  await prisma.siteSettings.upsert({
    where: { id: "default" },
    update: {},
    create: {
      id: "default",
      companyName: "ESIL Locations",
      tagline: "Location de matériel et d'animations événementielles",
      phone: "09 61 26 08 46",
      addressLine: "5 impasse des Grands Vals",
      postalCode: "78520",
      city: "Limay",
      openingHours: "Du mardi au vendredi : 10h – 12h30 et 14h30 – 18h30\nLe samedi : 10h – 12h30",
      serviceArea:
        "Yvelines (78), Essonne (91), Hauts-de-Seine (92), Seine-et-Marne (77), Seine-Saint-Denis (93), Val-d'Oise (95), Val-de-Marne (94), Oise (60), Eure (27), Eure-et-Loir (28) et partout en France.",
    },
  });
  console.log("✔ Réglages du site (coordonnées issues de l'export WooCommerce, à vérifier)");

  for (const p of PAGES) {
    await prisma.page.upsert({
      where: { slug: p.slug },
      update: {},
      create: { ...p, isPublished: true, needsReview: true },
    });
  }
  console.log(`✔ ${PAGES.length} pages légales (contenu à compléter)`);

  const redirects = [
    { fromPath: "/boutique", toPath: "/catalogue" },
    { fromPath: "/shop", toPath: "/catalogue" },
    { fromPath: "/cart", toPath: "/panier" },
    { fromPath: "/mon-compte", toPath: "/contact" },
    { fromPath: "/nous-contacter", toPath: "/contact" },
  ];
  for (const r of redirects) {
    await prisma.redirect.upsert({ where: { fromPath: r.fromPath }, update: {}, create: { ...r, statusCode: 301, note: "Redirection par défaut (WooCommerce)" } });
  }
  console.log(`✔ ${redirects.length} redirections par défaut`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
