"use client";

import Link from "next/link";
import { useState, type ChangeEvent, type FormEvent } from "react";

type Season = "winter" | "summer";

const services = {
  winter: ["Driveway plowing", "Sidewalk shoveling", "Salting & de-icing", "Roof snow removal"],
  summer: ["Lawn mowing", "Garden & hedge care", "Yard cleanup", "Landscaping project"],
};

const timings = ["As soon as possible", "Today", "Tomorrow morning", "This week", "Flexible"];

const theme = {
  winter: { bg: "from-sky-100 via-white to-blue-50", button: "bg-sky-600 hover:bg-sky-700", ring: "focus:ring-sky-500" },
  summer: { bg: "from-green-100 via-white to-lime-50", button: "bg-green-600 hover:bg-green-700", ring: "focus:ring-green-500" },
};

export default function RequestPage() {
  const [season, setSeason] = useState<Season>("winter");
  const [service, setService] = useState(services.winter[0]);
  const [location, setLocation] = useState("");
  const [timing, setTiming] = useState(timings[0]);
  const [details, setDetails] = useState("");
  const [photo, setPhoto] = useState<string | null>(null);
  const [submitted, setSubmitted] = useState(false);

  const t = theme[season];
  const inputClass = `w-full rounded-xl border border-gray-200 bg-white px-4 py-3 outline-none focus:ring-2 ${t.ring}`;

  function changeSeason(s: Season) {
    setSeason(s);
    setService(services[s][0]);
  }

  function handlePhoto(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (file) setPhoto(URL.createObjectURL(file));
  }

  function handleSubmit(e: FormEvent) {
    e.preventDefault(); // stop the browser from reloading the page
    setSubmitted(true);
  }

  return (
    <main className={`min-h-screen bg-gradient-to-br ${t.bg} px-6 py-10 text-gray-900`}>
      <div className="mx-auto max-w-2xl">
        <Link href="/" className="text-sm font-medium text-gray-500 hover:text-gray-900">
          ← Back to Seasonly
        </Link>

        <h1 className="mt-6 text-4xl font-extrabold">Request a job</h1>
        <p className="mt-2 text-gray-600">Tell us what you need. We&apos;ll match you with local pros.</p>

        {!submitted ? (
          <form onSubmit={handleSubmit} className="mt-8 space-y-6 rounded-2xl bg-white/80 p-6 shadow-sm ring-1 ring-gray-100">
            {/* Season */}
            <div className="flex gap-2">
              {(["winter", "summer"] as Season[]).map((s) => (
                <button
                  type="button"
                  key={s}
                  onClick={() => changeSeason(s)}
                  className={`flex-1 rounded-xl px-4 py-3 font-medium transition ${
                    season === s ? `${theme[s].button} text-white` : "bg-gray-100 text-gray-600 hover:bg-gray-200"
                  }`}
                >
                  {s === "winter" ? "❄️ Snow removal" : "🌿 Yard & landscaping"}
                </button>
              ))}
            </div>

            {/* Service */}
            <label className="block">
              <span className="mb-2 block font-semibold">Service</span>
              <select value={service} onChange={(e) => setService(e.target.value)} className={inputClass}>
                {services[season].map((s) => (
                  <option key={s}>{s}</option>
                ))}
              </select>
            </label>

            {/* Location */}
            <label className="block">
              <span className="mb-2 block font-semibold">Location</span>
              <input
                required
                value={location}
                onChange={(e) => setLocation(e.target.value)}
                placeholder="City or postal code"
                className={inputClass}
              />
            </label>

            {/* Timing */}
            <label className="block">
              <span className="mb-2 block font-semibold">When do you need it?</span>
              <select value={timing} onChange={(e) => setTiming(e.target.value)} className={inputClass}>
                {timings.map((x) => (
                  <option key={x}>{x}</option>
                ))}
              </select>
            </label>

            {/* Details */}
            <label className="block">
              <span className="mb-2 block font-semibold">Describe the job</span>
              <textarea
                required
                rows={4}
                value={details}
                onChange={(e) => setDetails(e.target.value)}
                placeholder={
                  season === "winter"
                    ? "e.g. Two-car driveway plus front walkway, about 20cm of snow. Need it done before 7am."
                    : "e.g. Front and back lawn need mowing, hedges are overgrown along the fence."
                }
                className={inputClass}
              />
            </label>

            {/* Photo */}
            <label className="block">
              <span className="mb-2 block font-semibold">
                Photo <span className="font-normal text-gray-400">(optional)</span>
              </span>
              <input type="file" accept="image/*" onChange={handlePhoto} className="text-sm" />
              {photo && <img src={photo} alt="Job preview" className="mt-3 max-h-60 rounded-xl object-cover" />}
            </label>

            <button type="submit" className={`w-full rounded-xl py-4 font-semibold text-white transition ${t.button}`}>
              Get matched
            </button>
          </form>
        ) : (
          <div className="mt-8 rounded-2xl bg-white p-6 shadow-sm ring-1 ring-gray-100">
            <h2 className="text-2xl font-bold">Your job request</h2>
            <dl className="mt-4 space-y-3">
              <div><dt className="text-sm text-gray-500">Service</dt><dd className="font-medium">{service}</dd></div>
              <div><dt className="text-sm text-gray-500">Location</dt><dd className="font-medium">{location}</dd></div>
              <div><dt className="text-sm text-gray-500">Timing</dt><dd className="font-medium">{timing}</dd></div>
              <div><dt className="text-sm text-gray-500">Details</dt><dd className="font-medium">{details}</dd></div>
            </dl>
            {photo && <img src={photo} alt="Job" className="mt-4 max-h-60 rounded-xl object-cover" />}
            <p className="mt-6 rounded-xl bg-gray-50 p-4 text-sm text-gray-600">
              🤖 Coming next: Seasonly&apos;s AI will turn this into a clear job post with an estimated job size and price range.
            </p>
            <button
              onClick={() => setSubmitted(false)}
              className="mt-6 rounded-xl bg-gray-100 px-5 py-3 font-medium hover:bg-gray-200"
            >
              ← Edit request
            </button>
          </div>
        )}
      </div>
    </main>
  );
}