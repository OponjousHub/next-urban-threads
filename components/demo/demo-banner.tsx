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
        {" — "}
        Explore the storefront and administration area. You can create, edit and
        delete your own data, including creating your own administrator account
        and changing its password. Your activities are isolated from other
        visitors and automatically removed within 24 hours. No real payments are
        processed and no actual emails are sent.
      </p>
    </div>
  );
}
