"use client";

import { type ReactNode } from "react";
import { moveCategoryAction } from "@/lib/actions/admin/categories";
import { ActionForm } from "./form-controls";

export function CategoryMoveButton({ id, direction, disabled, children }: { id: string; direction: "up" | "down"; disabled: boolean; children: ReactNode }) {
  return (
    <ActionForm action={moveCategoryAction.bind(null, id, direction)}>
      {() => (
        <button type="submit" disabled={disabled} className="grid size-6 place-items-center rounded-md text-muted hover:bg-white/10 hover:text-paper disabled:opacity-20" aria-label={direction === "up" ? "Monter" : "Descendre"}>
          {children}
        </button>
      )}
    </ActionForm>
  );
}
