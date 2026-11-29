"use client";

import Link from "next/link";
import { startTransition, useActionState, useState, type FormEvent } from "react";
import { saveCompany, type CompanyFormState } from "./actions";
import { EQUIPMENT, SEASONS, SERVICES, type Season } from "@/lib/constants";
import { PROVINCES } from "@/lib/fees";

export type CompanyValues = {
  name: string;
  description: string | null;
  city: string;
  postal_code: string | null;
  phone: string | null;
  seasons: string[];
  services: string[];
  equipment: string[];
  crew_size: number;
  insured: boolean;
  service_radius_km: number;
  max_jobs_per_day: number;
  accepting_jobs: boolean;
  surge_multiplier: number;
  instant_book: boolean;
  province?: string;
  gst_hst_number?: string | null;
};

const RADIUS_OPTIONS = [5, 10, 15, 25, 40, 60];

// Simple on/off switch used for the yes/no settings
function Toggle({
  on,
  onChange,
  title,
  text,
}: {
  on: boolean;
  onChange: (value: boolean) => void;
  title: string;
  text: string;
}) {
  return (
    <button
      type="button"
      onClick={() => onChange(!on)}
      aria-pressed={on}
      className={`flex w-full items-start gap-4 rounded-2xl border-2 p-4 text-left transition ${
        on ? "border-sky-500 bg-sky-50" : "border-slate-200 hover:border-slate-300"
      }`}
    >
      <span className={`mt-0.5 flex h-6 w-11 shrink-0 items-center rounded-full p-0.5 transition ${on ? "bg-sky-600" : "bg-slate-300"}`}>
        <span className={`h-5 w-5 rounded-full bg-white shadow transition ${on ? "translate-x-5" : ""}`} />
      </span>
      <span>
        <span className="block font-semibold">{title}</span>
        <span className="mt-0.5 block text-sm text-slate-500">{text}</span>
      </span>
    </button>
  );
}

const seasonInfo: Record<Season, { label: string; text: string; active: string; chip: string }> = {
  winter: {
    label: "Winter",
    text: "Snow removal",
    active: "border-sky-500 bg-sky-50",
    chip: "border-sky-500 bg-sky-600 text-white",
  },
  summer: {
    label: "Summer",
    text: "Lawn & landscaping",
    active: "border-green-500 bg-green-50",
    chip: "border-green-500 bg-green-600 text-white",
  },
};

export default function CompanyForm({ initial }: { initial: CompanyValues | null }) {
  const [state, formAction, isPending] = useActionState<CompanyFormState, FormData>(saveCompany, { status: "idle" });

  const [name, setName] = useState(initial?.name ?? "");
  const [description, setDescription] = useState(initial?.description ?? "");
  const [city, setCity] = useState(initial?.city ?? "");
  const [postalCode, setPostalCode] = useState(initial?.postal_code ?? "");
  const [phone, setPhone] = useState(initial?.phone ?? "");
  const [seasons, setSeasons] = useState<Season[]>(
    (initial?.seasons ?? ["winter", "summer"]).filter((s): s is Season => SEASONS.includes(s as Season))
  );
  const [services, setServices] = useState<string[]>(initial?.services ?? []);
  const [equipment, setEquipment] = useState<string[]>(initial?.equipment ?? []);
  const [crewSize, setCrewSize] = useState(initial?.crew_size ?? 1);
  const [insured, setInsured] = useState(initial?.insured ?? false);
  const [radius, setRadius] = useState(initial?.service_radius_km ?? 15);
  const [maxJobs, setMaxJobs] = useState(initial?.max_jobs_per_day ?? 5);
  const [acceptingJobs, setAcceptingJobs] = useState(initial?.accepting_jobs ?? true);
  const [surge, setSurge] = useState(Number(initial?.surge_multiplier ?? 1));
  const [instantBook, setInstantBook] = useState(initial?.instant_book ?? false);
  const [province, setProvince] = useState(initial?.province ?? "ON");
  const [gstHst, setGstHst] = useState(initial?.gst_hst_number ?? "");
  const [edited, setEdited] = useState<string[]>([]);

  const errors: NonNullable<CompanyFormState["fieldErrors"]> =
    state.status === "error"
      ? Object.fromEntries(Object.entries(state.fieldErrors ?? {}).filter(([field]) => !edited.includes(field)))
      : {};
  const markEdited = (field: string) => setEdited((prev) => (prev.includes(field) ? prev : [...prev, field]));

  const inputClass = (error?: string) =>
    `w-full rounded-xl border bg-white px-4 py-3 outline-none transition focus:ring-4 ${
      error ? "border-red-400 focus:ring-red-500/20" : "border-slate-200 focus:border-sky-500 focus:ring-sky-500/20"
    }`;

  function toggleSeason(season: Season) {
    markEdited("seasons");
    if (seasons.includes(season)) {
      setSeasons(seasons.filter((s) => s !== season));
      // Drop services that belong to the season being turned off
      setServices(services.filter((service) => !SERVICES[season].includes(service)));
      setEquipment(equipment.filter((item) => !EQUIPMENT[season].includes(item)));
    } else {
      setSeasons([...seasons, season]);
    }
  }

  function toggleService(service: string) {
    markEdited("services");
    setServices(services.includes(service) ? services.filter((s) => s !== service) : [...services, service]);
  }

  function toggleEquipment(item: string) {
    markEdited("equipment");
    setEquipment(equipment.includes(item) ? equipment.filter((e) => e !== item) : [...equipment, item]);
  }

  function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setEdited([]);
    const formData = new FormData();
    formData.set("name", name);
    formData.set("description", description);
    formData.set("city", city);
    formData.set("postal_code", postalCode);
    formData.set("phone", phone);
    seasons.forEach((s) => formData.append("seasons", s));
    services.forEach((s) => formData.append("services", s));
    equipment.forEach((item) => formData.append("equipment", item));
    formData.set("crew_size", String(crewSize));
    formData.set("insured", String(insured));
    formData.set("service_radius_km", String(radius));
    formData.set("max_jobs_per_day", String(maxJobs));
    formData.set("accepting_jobs", String(acceptingJobs));
    formData.set("surge_multiplier", String(surge));
    formData.set("instant_book", String(instantBook));
    formData.set("province", province);
    formData.set("gst_hst_number", gstHst);
    startTransition(() => formAction(formData));
  }

  return (
    <form onSubmit={handleSubmit} noValidate className="space-y-8">
      {state.status === "error" && state.message && (
        <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-medium text-red-700">
          {state.message}
        </div>
      )}

      {/* ---------- Business details ---------- */}
      <section className="rounded-3xl bg-white p-6 shadow-sm ring-1 ring-slate-100 md:p-8">
        <h2 className="text-lg font-semibold">Business details</h2>
        <p className="mt-1 text-sm text-slate-500">This is what homeowners see when you respond to their job.</p>

        <div className="mt-6 space-y-5">
          <label className="block">
            <span className="mb-2 block text-sm font-medium text-slate-700">Company name</span>
            <input
              value={name}
              onChange={(e) => {
                setName(e.target.value);
                markEdited("name");
              }}
              placeholder="e.g. North Shore Snow & Lawn"
              autoComplete="organization"
              className={inputClass(errors.name)}
            />
            {errors.name && <span className="mt-1.5 block text-sm text-red-600">{errors.name}</span>}
          </label>

          <label className="block">
            <span className="mb-2 block text-sm font-medium text-slate-700">
              About your company <span className="font-normal text-slate-400">(optional)</span>
            </span>
            <textarea
              rows={3}
              value={description}
              onChange={(e) => {
                setDescription(e.target.value);
                markEdited("description");
              }}
              placeholder="e.g. Family-run crew with 10 years of experience. Fully insured, 24/7 storm response."
              className={inputClass(errors.description)}
            />
            <span className="mt-1.5 flex justify-between text-sm">
              <span className="text-red-600">{errors.description}</span>
              <span className="text-slate-400">{description.length}/500</span>
            </span>
          </label>

          <div className="grid gap-5 sm:grid-cols-3">
            <label className="block sm:col-span-1">
              <span className="mb-2 block text-sm font-medium text-slate-700">City you serve</span>
              <input
                value={city}
                onChange={(e) => {
                  setCity(e.target.value);
                  markEdited("city");
                }}
                placeholder="e.g. Toronto"
                autoComplete="address-level2"
                className={inputClass(errors.city)}
              />
              {errors.city && <span className="mt-1.5 block text-sm text-red-600">{errors.city}</span>}
            </label>
            <label className="block">
              <span className="mb-2 block text-sm font-medium text-slate-700">
                Postal code <span className="font-normal text-slate-400">(optional)</span>
              </span>
              <input
                value={postalCode}
                onChange={(e) => {
                  setPostalCode(e.target.value);
                  markEdited("postal_code");
                }}
                autoComplete="postal-code"
                className={inputClass(errors.postal_code)}
              />
              {errors.postal_code && <span className="mt-1.5 block text-sm text-red-600">{errors.postal_code}</span>}
            </label>
            <label className="block">
              <span className="mb-2 block text-sm font-medium text-slate-700">
                Phone <span className="font-normal text-slate-400">(optional)</span>
              </span>
              <input
                type="tel"
                value={phone}
                onChange={(e) => {
                  setPhone(e.target.value);
                  markEdited("phone");
                }}
                autoComplete="tel"
                className={inputClass(errors.phone)}
              />
              {errors.phone && <span className="mt-1.5 block text-sm text-red-600">{errors.phone}</span>}
            </label>
          </div>
        </div>
      </section>

      {/* ---------- Tax ---------- */}
      <section className="rounded-3xl bg-white p-6 shadow-sm ring-1 ring-slate-100 md:p-8">
        <h2 className="text-lg font-semibold">Tax details</h2>
        <p className="mt-1 text-sm text-slate-500">Used on invoices. GST/HST is only added if you&apos;re registered.</p>
        <div className="mt-6 grid gap-5 sm:grid-cols-2">
          <label className="block">
            <span className="mb-2 block text-sm font-medium text-slate-700">Province</span>
            <select value={province} onChange={(e) => setProvince(e.target.value)} className={inputClass()}>
              {PROVINCES.map((p) => (
                <option key={p.code} value={p.code}>
                  {p.name}
                </option>
              ))}
            </select>
          </label>
          <label className="block">
            <span className="mb-2 block text-sm font-medium text-slate-700">
              GST/HST number <span className="font-normal text-slate-400">(optional)</span>
            </span>
            <input
              value={gstHst}
              onChange={(e) => setGstHst(e.target.value)}
              placeholder="e.g. 123456789 RT0001"
              className={inputClass(errors.gst_hst_number)}
            />
            {errors.gst_hst_number && <span className="mt-1.5 block text-sm text-red-600">{errors.gst_hst_number}</span>}
          </label>
        </div>
      </section>

      {/* ---------- Seasons & services ---------- */}
      <section className="rounded-3xl bg-white p-6 shadow-sm ring-1 ring-slate-100 md:p-8">
        <h2 className="text-lg font-semibold">Seasons &amp; services</h2>
        <p className="mt-1 text-sm text-slate-500">You&apos;ll only see jobs for the services you pick here.</p>

        <div className="mt-6 grid gap-3 sm:grid-cols-2">
          {SEASONS.map((season) => (
            <button
              type="button"
              key={season}
              onClick={() => toggleSeason(season)}
              aria-pressed={seasons.includes(season)}
              className={`flex items-center justify-between rounded-2xl border-2 p-4 text-left transition ${
                seasons.includes(season) ? seasonInfo[season].active : "border-slate-200 hover:border-slate-300"
              }`}
            >
              <span>
                <span className="block font-semibold">{seasonInfo[season].label}</span>
                <span className="block text-sm text-slate-500">{seasonInfo[season].text}</span>
              </span>
              <span
                className={`flex h-6 w-6 items-center justify-center rounded-md border-2 text-sm font-bold ${
                  seasons.includes(season) ? seasonInfo[season].chip : "border-slate-300 text-transparent"
                }`}
              >
                ✓
              </span>
            </button>
          ))}
        </div>
        {errors.seasons && <span className="mt-2 block text-sm text-red-600">{errors.seasons}</span>}

        {seasons.length > 0 && (
          <div className="mt-6 space-y-5">
            {seasons.map((season) => (
              <div key={season}>
                <p className="mb-2 text-sm font-medium text-slate-700">{seasonInfo[season].label} services</p>
                <div className="flex flex-wrap gap-2">
                  {SERVICES[season].map((service) => (
                    <button
                      type="button"
                      key={service}
                      onClick={() => toggleService(service)}
                      aria-pressed={services.includes(service)}
                      className={`rounded-full border px-4 py-2 text-sm font-medium transition ${
                        services.includes(service)
                          ? seasonInfo[season].chip
                          : "border-slate-200 bg-white text-slate-700 hover:border-slate-300"
                      }`}
                    >
                      {services.includes(service) ? "✓ " : ""}
                      {service}
                    </button>
                  ))}
                </div>
              </div>
            ))}
          </div>
        )}
        {errors.services && <span className="mt-2 block text-sm text-red-600">{errors.services}</span>}
      </section>

      {/* ---------- Crew & equipment ---------- */}
      <section className="rounded-3xl bg-white p-6 shadow-sm ring-1 ring-slate-100 md:p-8">
        <h2 className="text-lg font-semibold">Crew &amp; equipment</h2>
        <p className="mt-1 text-sm text-slate-500">
          Used for smart matching: you&apos;re shown jobs your equipment and crew can actually handle.
        </p>

        {seasons.length === 0 ? (
          <p className="mt-6 text-sm text-slate-500">Choose a season above to pick your equipment.</p>
        ) : (
          <div className="mt-6 space-y-5">
            {seasons.map((season) => (
              <div key={season}>
                <p className="mb-2 text-sm font-medium text-slate-700">{seasonInfo[season].label} equipment</p>
                <div className="flex flex-wrap gap-2">
                  {EQUIPMENT[season].map((item) => (
                    <button
                      type="button"
                      key={item}
                      onClick={() => toggleEquipment(item)}
                      aria-pressed={equipment.includes(item)}
                      className={`rounded-full border px-4 py-2 text-sm font-medium transition ${
                        equipment.includes(item)
                          ? seasonInfo[season].chip
                          : "border-slate-200 bg-white text-slate-700 hover:border-slate-300"
                      }`}
                    >
                      {equipment.includes(item) ? "✓ " : ""}
                      {item}
                    </button>
                  ))}
                </div>
              </div>
            ))}
          </div>
        )}
        {errors.equipment && <span className="mt-2 block text-sm text-red-600">{errors.equipment}</span>}

        <div className="mt-6 grid gap-5 sm:grid-cols-2">
          <label className="block">
            <span className="mb-2 block text-sm font-medium text-slate-700">Crew size (people)</span>
            <input
              type="number"
              min={1}
              max={100}
              value={crewSize}
              onChange={(e) => setCrewSize(Number(e.target.value))}
              className={inputClass()}
            />
          </label>
          <div className="flex items-end">
            <Toggle
              on={insured}
              onChange={setInsured}
              title="We're insured"
              text="Shown as a badge to homeowners."
            />
          </div>
        </div>
      </section>

      {/* ---------- Availability & pricing ---------- */}
      <section className="rounded-3xl bg-white p-6 shadow-sm ring-1 ring-slate-100 md:p-8">
        <h2 className="text-lg font-semibold">Availability &amp; pricing</h2>
        <p className="mt-1 text-sm text-slate-500">Control how much work you take on and how you price it.</p>

        <div className="mt-6 grid gap-5 sm:grid-cols-2">
          <label className="block">
            <span className="mb-2 block text-sm font-medium text-slate-700">Service radius</span>
            <select value={radius} onChange={(e) => setRadius(Number(e.target.value))} className={inputClass()}>
              {RADIUS_OPTIONS.map((km) => (
                <option key={km} value={km}>
                  {km} km around {city || "your city"}
                </option>
              ))}
            </select>
          </label>
          <label className="block">
            <span className="mb-2 block text-sm font-medium text-slate-700">Max jobs per day</span>
            <input
              type="number"
              min={1}
              max={100}
              value={maxJobs}
              onChange={(e) => setMaxJobs(Number(e.target.value))}
              className={inputClass()}
            />
          </label>
        </div>

        <div className="mt-6">
          <div className="flex items-baseline justify-between">
            <span className="text-sm font-medium text-slate-700">Storm &amp; peak-season surge pricing</span>
            <span className="text-lg font-bold">{surge.toFixed(2)}×</span>
          </div>
          <input
            type="range"
            min={1}
            max={2}
            step={0.05}
            value={surge}
            onChange={(e) => setSurge(Number(e.target.value))}
            className="mt-3 w-full accent-sky-600"
          />
          <p className="mt-1 text-sm text-slate-500">
            {surge > 1
              ? `Your suggested quotes are raised by ${Math.round((surge - 1) * 100)}% while surge is on. Turn it back to 1.00× after the storm.`
              : "Off. Raise this during heavy storms or your busiest weeks."}
          </p>
        </div>

        <div className="mt-6 grid gap-3">
          <Toggle
            on={acceptingJobs}
            onChange={setAcceptingJobs}
            title="Accepting new jobs"
            text="Turn off to pause new jobs, for example when your schedule is full."
          />
          <Toggle
            on={instantBook}
            onChange={setInstantBook}
            title="Instant booking"
            text="Homeowners can book you instantly at Seasonly's upfront price (with your surge), without waiting for a quote."
          />
        </div>
      </section>

      <div className="flex flex-wrap items-center gap-3">
        <button
          type="submit"
          disabled={isPending}
          className="rounded-full bg-sky-600 px-8 py-3.5 font-semibold text-white shadow-lg transition hover:bg-sky-500 disabled:opacity-70"
        >
          {isPending ? "Saving…" : initial ? "Save changes" : "Create company profile"}
        </button>
        <Link href="/dashboard" className="rounded-full px-6 py-3.5 font-semibold text-slate-600 hover:text-slate-900">
          Cancel
        </Link>
      </div>
    </form>
  );
}
