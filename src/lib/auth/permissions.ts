/**
 * Matrice des permissions du back-office. Toute action serveur et toute page
 * d'administration vérifie une permission via `requirePermission` (guards.ts).
 */
export type AppRole = "ADMIN" | "EDITOR";

export const PERMISSIONS = {
  "dashboard:view": ["ADMIN", "EDITOR"],
  "products:manage": ["ADMIN", "EDITOR"],
  "products:delete": ["ADMIN"],
  "categories:manage": ["ADMIN", "EDITOR"],
  "categories:delete": ["ADMIN"],
  "quotes:view": ["ADMIN", "EDITOR"],
  "quotes:update": ["ADMIN", "EDITOR"],
  "quotes:delete": ["ADMIN"],
  "reservations:manage": ["ADMIN", "EDITOR"],
  "messages:view": ["ADMIN", "EDITOR"],
  "content:manage": ["ADMIN", "EDITOR"],
  "settings:manage": ["ADMIN"],
  "users:manage": ["ADMIN"],
  "import:run": ["ADMIN"],
  "redirects:manage": ["ADMIN"],
} as const satisfies Record<string, readonly AppRole[]>;

export type Permission = keyof typeof PERMISSIONS;

export function can(role: AppRole | null | undefined, permission: Permission): boolean {
  if (!role) return false;
  return (PERMISSIONS[permission] as readonly AppRole[]).includes(role);
}
