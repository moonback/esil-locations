import type { DefaultSession } from "next-auth";

declare module "next-auth" {
  interface User {
    role: "ADMIN" | "EDITOR";
  }
  interface Session {
    user: { id: string; role: "ADMIN" | "EDITOR" } & DefaultSession["user"];
  }
}

declare module "@auth/core/jwt" {
  interface JWT {
    uid?: string;
    role?: "ADMIN" | "EDITOR";
  }
}
