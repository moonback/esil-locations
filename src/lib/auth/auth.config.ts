import type { NextAuthConfig } from "next-auth";

/** Configuration partagée (sans accès BDD) : utilisable dans le proxy. */
export const authConfig = {
  pages: { signIn: "/admin/connexion" },
  session: { strategy: "jwt", maxAge: 60 * 60 * 8 },
  trustHost: true,
  providers: [],
  callbacks: {
    jwt({ token, user }) {
      if (user) {
        token.uid = user.id;
        token.role = user.role;
      }
      return token;
    },
    session({ session, token }) {
      if (session.user && typeof token.uid === "string") {
        session.user.id = token.uid;
        session.user.role = token.role === "ADMIN" ? "ADMIN" : "EDITOR";
      }
      return session;
    },
  },
} satisfies NextAuthConfig;
