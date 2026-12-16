import { BetaForm } from "./BetaSignup";

/** The beta sign-up card at the bottom of the page; same form as the pop-up. */
export function ContactForm() {
  return (
    <div className="rounded-[1.75rem] border border-border-divider bg-white p-6 shadow-raised md:p-7 lg:p-10">
      <h3 className="text-xl type-display text-text-primary md:text-[22px]">Become a beta tester</h3>
      <p className="mb-5 text-sm type-meta text-text-secondary">
        Be among the first to try ForkThis!
      </p>
      <BetaForm />
    </div>
  );
}
