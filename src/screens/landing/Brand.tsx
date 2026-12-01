import { Logo } from "@/components/Shell/Logo";

/** ForkThis! wordmark for the landing page; `reversed` is the light version for dark backgrounds. */
export function Brand({ className, reversed = false }: { className?: string; reversed?: boolean }) {
  return <Logo size="md" reversed={reversed} className={className} />;
}
