import { expect, test } from "@playwright/test";

test.describe("site public", () => {
  test("accueil : hero, catégories et produits", async ({ page }) => {
    await page.goto("/");
    await expect(page.getByRole("heading", { level: 1 })).toContainText("Votre événement");
    await expect(page.getByRole("link", { name: /Explorer le catalogue/ })).toBeVisible();
    await expect(page.locator("article").first()).toBeVisible();
    await expect(page.locator('script[type="application/ld+json"]').first()).toBeAttached();
  });

  test("catalogue : recherche instantanée, filtre et produits non publiés masqués", async ({ page }) => {
    await page.goto("/catalogue");
    await expect(page.getByTestId("catalog-count")).toContainText(/\d+ équipements/);
    await expect(page.getByText("Produit brouillon E2E")).toHaveCount(0);
    await page.getByLabel("Rechercher dans le catalogue").fill("lyre");
    await expect(page).toHaveURL(/q=lyre/);
    await expect(page.getByTestId("catalog-count")).toContainText("1 équipement");
    await expect(page.getByRole("link", { name: "Lyre Beam E2E" })).toBeVisible();
  });

  test("catégorie avec sous-catégorie et fil d'Ariane", async ({ page }) => {
    await page.goto("/catalogue/sonorisation");
    await expect(page.getByRole("heading", { level: 1, name: "Sonorisation" })).toBeVisible();
    await expect(page.getByRole("link", { name: "Micro HF E2E" })).toBeVisible();
    await expect(page.getByRole("navigation", { name: "Fil d'Ariane" })).toContainText("Catalogue");
  });

  test("parcours complet : sélection persistante puis demande de devis", async ({ page }) => {
    await page.goto("/produit/lyre-beam-e2e");
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("Lyre Beam E2E");
    await page.getByLabel("Augmenter la quantité").click();
    await page.getByRole("button", { name: /Ajouter à ma sélection/ }).click();
    await expect(page.getByTestId("cart-count").first()).toHaveText("2");

    await page.goto("/produit/structure-e2e");
    await page.getByRole("button", { name: /Ajouter à ma sélection/ }).click();

    await page.goto("/panier");
    await page.reload();
    await expect(page.getByTestId("cart-lines").locator("li")).toHaveCount(2);
    await expect(page.getByTestId("cart-estimate")).toHaveText(/60\s?€/);
    await expect(page.getByText(/sur devis » non inclus/)).toBeVisible();

    await page.getByRole("link", { name: /Demander mon devis/ }).click();
    await page.locator("#firstName").fill("Camille");
    await page.locator("#lastName").fill("Test");
    await page.locator("#email").fill("camille@example.com");
    await page.locator("#phone").fill("06 12 34 56 78");
    await page.locator("#eventType").selectOption("Anniversaire");
    await page.locator("#eventStartDate").fill("2030-01-01".replace("2030", String(new Date().getFullYear() + 1)));
    await page.locator("#eventEndDate").fill("2030-01-02".replace("2030", String(new Date().getFullYear() + 1)));
    await page.locator("#deliveryAddress").fill("1 place de la Fête");
    await page.locator("#postalCode").fill("78520");
    await page.locator("#city").fill("Limay");
    await page.locator('input[name="consent"]').check();
    await page.waitForTimeout(2600); // délai minimal anti-robot
    await page.getByRole("button", { name: "Envoyer ma demande" }).click();
    await expect(page).toHaveURL(/devis\/confirmation\?ref=ESIL-/);
    await expect(page.getByTestId("quote-reference")).toHaveText(/^ESIL-\d{4}-[A-Z0-9]{6}$/);
    await expect(page.getByTestId("cart-count").first()).toHaveText("0");
  });

  test("le formulaire de devis signale les erreurs de saisie", async ({ page }) => {
    await page.goto("/produit/micro-hf-e2e");
    await page.getByRole("button", { name: /Ajouter à ma sélection/ }).click();
    await page.goto("/devis");
    await page.getByRole("button", { name: "Envoyer ma demande" }).click();
    await expect(page.getByText("Le prénom est requis")).toBeVisible();
    await page.locator("#postalCode").fill("123");
    await page.locator("#city").focus();
    await expect(page.getByText(/Code postal français invalide/)).toBeVisible();
  });

  test("redirections 301 des anciennes URLs WooCommerce", async ({ request }) => {
    const shop = await request.get("/boutique", { maxRedirects: 0 });
    expect(shop.status()).toBe(301);
    expect(shop.headers().location).toMatch(/\/catalogue$/);
    const cat = await request.get("/categorie-produit/sonorisation/micro-hf/", { maxRedirects: 0 });
    expect(cat.status()).toBe(301);
    expect(cat.headers().location).toMatch(/\/catalogue\/micros$/);
    const legacyProduct = await request.get("/produit/location-enceinte-amplifiee/", { maxRedirects: 0 });
    expect(legacyProduct.status()).toBe(301);
    expect(legacyProduct.headers().location).toMatch(/\/produit\/enceinte-amplifiee-e2e$/);
    const sameSlug = await request.get("/produit/lyre-beam-e2e/", { maxRedirects: 0 });
    expect(sameSlug.status()).toBe(301);
    expect(sameSlug.headers().location).toMatch(/\/produit\/lyre-beam-e2e$/);
    const shopSlash = await request.get("/boutique/", { maxRedirects: 0 });
    expect(shopSlash.status()).toBe(301);
    expect(shopSlash.headers().location).toMatch(/\/catalogue$/);
  });

  test("SEO : sitemap, robots et métadonnées produit", async ({ page, request }) => {
    const sitemap = await (await request.get("/sitemap.xml")).text();
    expect(sitemap).toContain("/produit/lyre-beam-e2e");
    expect(sitemap).not.toContain("brouillon-e2e");
    expect(await (await request.get("/robots.txt")).text()).toContain("Disallow: /admin");
    await page.goto("/produit/lyre-beam-e2e");
    await expect(page.locator('link[rel="canonical"]')).toHaveAttribute("href", /\/produit\/lyre-beam-e2e$/);
    const ld = await page.locator('script[type="application/ld+json"]').allTextContents();
    expect(ld.join(" ")).toContain('"@type":"Product"');
  });

  test("page 404 personnalisée", async ({ page }) => {
    const res = await page.goto("/produit/inexistant-e2e");
    expect(res?.status()).toBe(404);
    await expect(page.getByText("Cette page a quitté la piste.")).toBeVisible();
  });
});
