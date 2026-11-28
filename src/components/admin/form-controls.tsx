"use client";

import { useRouter } from "next/navigation";
import { useActionState, useEffect, useRef, type ReactNode } from "react";
import { useFormStatus } from "react-dom";
import { CheckCircle2, AlertCircle, Loader2 } from "lucide-react";
import { buttonClasses, type ButtonVariant } from "@/components/ui/button";
import { cn } from "@/lib/utils/cn";
import { type ActionState } from "@/lib/actions/admin/types";

export function SubmitButton({ children, variant = "primary", className, pendingLabel }: { children: ReactNode; variant?: ButtonVariant; className?: string; pendingLabel?: string }) {
  const { pending } = useFormStatus();
  return (
    <button type="submit" disabled={pending} className={buttonClasses(variant, "md", className)}>
      {pending ? <Loader2 className="size-4 animate-spin" aria-hidden="true" /> : null}
      {pending && pendingLabel ? pendingLabel : children}
    </button>
  );
}

export function ActionMessage({ state }: { state: ActionState }) {
  if (!state.message) return null;
  return (
    <p role={state.ok ? "status" : "alert"} className={cn("flex items-center gap-2 rounded-2xl border p-3 text-sm", state.ok ? "border-success/30 bg-success/10 text-success" : "border-danger/40 bg-danger/10 text-danger")}>
      {state.ok ? <CheckCircle2 className="size-4 shrink-0" aria-hidden="true" /> : <AlertCircle className="size-4 shrink-0" aria-hidden="true" />}
      {state.message}
    </p>
  );
}

/**
 * Formulaire relié à une action serveur : messages, erreurs par champ,
 * redirection éventuelle, rafraîchissement des données affichées.
 */
export function ActionForm({
  action,
  children,
  className,
  resetOnSuccess = false,
  confirm,
}: {
  action: (state: ActionState, formData: FormData) => Promise<ActionState>;
  children: (state: ActionState) => ReactNode;
  className?: string;
  resetOnSuccess?: boolean;
  confirm?: string;
}) {
  const [state, formAction] = useActionState(action, { ok: false, message: null });
  const router = useRouter();
  const ref = useRef<HTMLFormElement>(null);
  useEffect(() => {
    if (state.ok && state.redirectTo) router.push(state.redirectTo);
    else if (state.ok) {
      router.refresh();
      if (resetOnSuccess) ref.current?.reset();
    }
  }, [state, router, resetOnSuccess]);
  return (
    <form
      ref={ref}
      action={formAction}
      className={className}
      onSubmit={(e) => {
        if (confirm && !window.confirm(confirm)) e.preventDefault();
      }}
    >
      {children(state)}
    </form>
  );
}

export function FieldErr({ state, name }: { state: ActionState; name: string }) {
  const msg = state.fieldErrors?.[name];
  return msg ? <p role="alert" className="mt-1.5 text-sm text-danger">{msg}</p> : null;
}
