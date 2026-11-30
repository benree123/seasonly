import { T } from "@/lib/i18n";
type Season = "winter" | "summer";

// A phone showing Seasonly's live job tracker (built in HTML, so it always matches the real app's look)
export default function PhoneMockup({ season }: { season: Season }) {
  const winter = season === "winter";
  const job = winter
    ? { service: "Driveway plowing", crew: "Polar Crew Snow (example)", price: "$58.76", eta: "12 min" }
    : { service: "Lawn mowing + edging", crew: "Fernway Lawn Care (example)", price: "$62.15", eta: "18 min" };
  const accent = winter ? "bg-sky-500" : "bg-emerald-500";
  const accentText = winter ? "text-sky-600" : "text-emerald-600";

  return (
    <div className="relative mx-auto w-[290px]">
      {/* Floating notifications */}
      <div className="absolute -left-24 top-16 z-10 hidden w-56 animate-fade-up rounded-2xl bg-white/95 p-3 text-xs shadow-2xl ring-1 ring-black/5 backdrop-blur sm:block">
        <p className="font-semibold text-slate-900">
          <T>{winter ? "⚡ Storm Autopilot" : "🌿 Grass Clock"}</T>
        </p>
        <p className="mt-0.5 text-slate-500">
          <T>{winter ? "12 cm forecast tonight. Snow clearing requested for you." : "Fast growth this week. Time to mow again."}</T>
        </p>
      </div>
      <div className="absolute -right-20 bottom-28 z-10 hidden w-48 animate-fade-up rounded-2xl bg-white/95 p-3 text-xs shadow-2xl ring-1 ring-black/5 backdrop-blur [animation-delay:400ms] sm:block">
        <p className="font-semibold text-slate-900"><T>{"📸 After photo received"}</T></p>
        <p className="mt-0.5 text-slate-500"><T>{"Review the work, then approve."}</T></p>
      </div>

      {/* Phone */}
      <div className="rounded-[2.75rem] bg-slate-900 p-3 shadow-[0_40px_80px_-20px_rgba(0,0,0,0.6)] ring-1 ring-white/10">
        <div className="relative overflow-hidden rounded-[2.2rem] bg-slate-50">
          <div className="absolute left-1/2 top-2 z-10 h-5 w-24 -translate-x-1/2 rounded-full bg-slate-900" />

          {/* Map area */}
          <div className={`relative h-56 ${winter ? "bg-gradient-to-br from-sky-100 via-slate-100 to-white" : "bg-gradient-to-br from-emerald-100 via-lime-50 to-white"}`}>
            <div className="absolute inset-0 opacity-60 [background-image:linear-gradient(#cbd5e1_1px,transparent_1px),linear-gradient(90deg,#cbd5e1_1px,transparent_1px)] [background-size:28px_28px]" />
            <svg viewBox="0 0 290 224" className="absolute inset-0 h-full w-full">
              <path d="M40 190 C 90 150, 120 170, 150 120 S 220 70, 245 55" fill="none" stroke={winter ? "#0ea5e9" : "#10b981"} strokeWidth="5" strokeLinecap="round" strokeDasharray="2 10" />
            </svg>
            <span className="absolute left-[30px] top-[168px] flex h-9 w-9 items-center justify-center rounded-full bg-white text-lg shadow-lg">{winter ? "🚜" : "🚚"}</span>
            <span className="absolute right-[30px] top-[36px] flex h-9 w-9 items-center justify-center rounded-full bg-slate-900 text-lg shadow-lg">🏠</span>
          </div>

          {/* Bottom sheet */}
          <div className="-mt-6 rounded-t-3xl bg-white px-5 pb-6 pt-4 shadow-[0_-10px_30px_-15px_rgba(0,0,0,0.25)]">
            <div className="mx-auto h-1 w-10 rounded-full bg-slate-200" />
            <div className="mt-4 flex items-center justify-between">
              <div>
                <p className="text-xs font-semibold uppercase tracking-wide text-slate-400"><T>{"Crew on the way"}</T></p>
                <p className="text-lg font-bold text-slate-900"><T>{"ETA"}</T>{" "}<T>{job.eta}</T></p>
              </div>
              <span className={`rounded-full ${accent} px-3 py-1 text-xs font-semibold text-white`}><T>{"Live"}</T></span>
            </div>
            <div className="mt-4 flex items-center gap-3 rounded-2xl bg-slate-50 p-3">
              <span className="flex h-10 w-10 items-center justify-center rounded-full bg-slate-900 text-sm font-bold text-white">
                {job.crew[0]}
              </span>
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-semibold text-slate-900"><T>{job.crew}</T></p>
                <p className="text-xs text-slate-500"><T>{"✓ Verified · Insured"}</T></p>
              </div>
            </div>
            {/* Progress */}
            <div className="mt-4 flex items-center gap-1.5">
              {["Booked", "On the way", "Arrived", "Done"].map((step, i) => (
                <div key={step} className="flex-1">
                  <div className={`h-1.5 rounded-full ${i <= 1 ? accent : "bg-slate-200"}`} />
                  <p className={`mt-1 text-[10px] ${i <= 1 ? "font-semibold text-slate-700" : "text-slate-400"}`}><T>{step}</T></p>
                </div>
              ))}
            </div>
            <div className="mt-4 flex items-center justify-between border-t border-slate-100 pt-3 text-sm">
              <span className="text-slate-500"><T>{job.service}</T></span>
              <span className={`font-bold ${accentText}`}>
                <T vars={{ price: job.price }}>{"🔒 {price} reserved"}</T>
              </span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
