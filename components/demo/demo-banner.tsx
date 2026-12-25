export default function DemoBanner() {
  if (process.env.DEMO_MODE !== "true") {
    return null;
  }

  return (
    <div
      role="status"
      className="w-full bg-amber-400 px-4 py-3 text-center text-sm text-gray-950"
    >
      <p className="mx-auto max-w-7xl leading-relaxed">
        <strong className="font-bold">RAYNTA LIVE DEMO</strong>
        **RAYNTA LIVE DEMO** — Explore the storefront and admin area. Create,
        edit and delete your own data, including your administrator account.
        Your activities are private and automatically deleted within 24 hours.
        Payments are simulated. No real money is charged. You may receive
        Paystack or Flutterwave test payment alerts, but no actual charges are
        made. RAYNTA does not send application emails.
      </p>
    </div>
  );
}
