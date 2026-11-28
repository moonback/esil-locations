import Link from "next/link";
import { type ComponentProps } from "react";
import { cn } from "@/lib/utils/cn";

export type ButtonVariant = "primary" | "lime" | "outline" | "ghost" | "light" | "danger";
export type ButtonSize = "sm" | "md" | "lg";

const base =
  "group/btn relative inline-flex items-center justify-center gap-2 rounded-full font-semibold whitespace-nowrap transition-all duration-300 ease-[var(--ease-out-expo)] select-none disabled:pointer-events-none disabled:opacity-50 active:scale-[0.97]";

const variants: Record<ButtonVariant, string> = {
  primary: "bg-violet text-white shadow-[0_10px_30px_-10px_rgb(99_91_255/0.8)] hover:bg-violet-600 hover:shadow-[0_16px_40px_-12px_rgb(99_91_255/0.9)]",
  lime: "bg-lime text-ink hover:bg-lime-600 shadow-[0_10px_30px_-12px_rgb(215_243_106/0.7)]",
  outline: "border border-white/15 text-paper hover:border-white/40 hover:bg-white/5",
  ghost: "text-paper/80 hover:text-paper hover:bg-white/5",
  light: "bg-paper text-ink hover:bg-white",
  danger: "bg-danger/15 text-danger border border-danger/30 hover:bg-danger/25",
};

const sizes: Record<ButtonSize, string> = {
  sm: "h-9 px-4 text-sm",
  md: "h-11 px-5 text-[0.95rem]",
  lg: "h-14 px-7 text-base",
};

export function buttonClasses(variant: ButtonVariant = "primary", size: ButtonSize = "md", className?: string): string {
  return cn(base, variants[variant], sizes[size], className);
}

type ButtonProps = ComponentProps<"button"> & { variant?: ButtonVariant; size?: ButtonSize };

export function Button({ variant = "primary", size = "md", className, type = "button", ...props }: ButtonProps) {
  return <button type={type} className={buttonClasses(variant, size, className)} {...props} />;
}

type ButtonLinkProps = ComponentProps<typeof Link> & { variant?: ButtonVariant; size?: ButtonSize };

export function ButtonLink({ variant = "primary", size = "md", className, ...props }: ButtonLinkProps) {
  return <Link className={buttonClasses(variant, size, className)} {...props} />;
}
