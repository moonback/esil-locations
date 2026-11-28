import { expect, test, type Page } from "@playwright/test";
import { E2E_ADMIN, E2E_EDITOR } from "./fixtures";

async function login(page: Page, account: { email: string; password: string }) {
  await page.goto("/admin/connexion");
  await page.locator("#email").fill(account.email);
  await page.locator("#password").fill(account.password);
  await page.getByRole("button", { name: "Se connecter" }).click();
  await expect(page).toHaveURL(/\/admin$/);
}

test.describe("back-office", () => {
  test("les pages d'administration exigent une connexion", async ({ page }) => {
    await page.goto("/admin/produits");
    await expect(page).toHaveURL(/\/admin\/connexion\?retour=%2Fadmin%2Fproduits/);
  });

  test("identifiants incorrects", async ({ page }) => {
    await page.goto("/admin/connexion");
    await page.locator("#email").fill(E2E_ADMIN.email);
    await page.locator("#password").fill("mauvais-mot-de-passe");
    await page.getByRole("button", { name: "Se connecter" }).click();
    await expect(page.getByText("Identifiants incorrects.")).toBeVisible();
    await expect(page.locator("#email")).toHaveValue(E2E_ADMIN.email);
  });

  test("administrateur : catégorie et produit créés puis visibles sur le site", async ({ page }) => {
    await login(page, E2E_ADMIN);
    await page.goto("/admin/categories");
    await page.locator("#c-name").fill("Jeux en bois E2E");
    await page.getByRole("button", { name: "Créer la catégorie" }).click();
    await expect(page.getByText("Catégorie « Jeux en bois E2E » créée.")).toBeVisible();

    await page.goto("/admin/produits/nouveau");
    await page.locator("#name").fill("Puissance 4 géant E2E");
    await page.locator("#priceAmount").fill("35");
    await page.locator("#status").selectOption("PUBLISHED");
    await page.locator("#categoryId").selectOption({ label: "Jeux en bois E2E" });
    await page.locator("#shortDescription").fill("<p>Jeu géant</p>");
    await page.getByRole("button", { name: "Enregistrer", exact: true }).click();
    await expect(page).toHaveURL(/\/admin\/produits\/[a-z0-9]+\?cree=1/);

    await page.goto("/produit/puissance-4-geant-e2e");
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("Puissance 4 géant E2E");
    await page.goto("/catalogue/jeux-en-bois-e2e");
    await expect(page.getByRole("link", { name: "Puissance 4 géant E2E" })).toBeVisible();
  });

  test("administrateur : suivi d'une demande de devis", async ({ page }) => {
    await login(page, E2E_ADMIN);
    await page.goto("/admin/devis?q=E2ETST");
    await page.getByRole("link", { name: "ESIL-0000-E2ETST" }).click();
    await expect(page.getByRole("heading", { level: 1, name: "ESIL-0000-E2ETST" })).toBeVisible();
    await page.locator("#q-status").selectOption("QUOTE_SENT");
    await page.locator("#q-comment").fill("Devis transmis");
    await page.getByRole("button", { name: "Mettre à jour" }).click();
    await expect(page.getByText("Statut mis à jour.")).toBeVisible();
    await expect(page.getByText("Nouvelle demande → Devis envoyé")).toBeVisible();
  });

  test("éditeur : accès restreint", async ({ page }) => {
    await login(page, E2E_EDITOR);
    await expect(page.getByRole("link", { name: "Utilisateurs" })).toHaveCount(0);
    await page.goto("/admin/utilisateurs");
    await expect(page).toHaveURL(/\/admin\?refus=1/);
    await expect(page.getByText("Vous n'avez pas accès à cette section.")).toBeVisible();
    await page.goto("/admin/produits");
    await expect(page.getByRole("heading", { name: "Produits" })).toBeVisible();
  });
});
