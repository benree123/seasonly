import { startCardSetup } from "@/app/billing/actions";

// Sends the user to Stripe's secure page to save a card, then back to `next`
export default function AddCardButton({
  next,
  label = "Add a payment card",
  className = "rounded-full bg-sky-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-sky-500",
}: {
  next: string;
  label?: string;
  className?: string;
}) {
  return (
    <form action={startCardSetup}>
      <input type="hidden" name="next" value={next} />
      <button className={className}>{label}</button>
    </form>
  );
}
