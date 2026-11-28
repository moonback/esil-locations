import bcrypt from "bcryptjs";

const ROUNDS = 12;

export function hashPassword(password: string): Promise<string> {
  return bcrypt.hash(password, ROUNDS);
}

export function verifyPassword(password: string, hash: string): Promise<boolean> {
  return bcrypt.compare(password, hash);
}

/** Hash factice pour égaliser le temps de réponse quand l'utilisateur n'existe pas. */
export const DUMMY_HASH = "$2b$12$jstu9NSZmGWpBn/58iL/cOHiYiCoWRj7bOeV7JcOEndAH8zR077yO";
