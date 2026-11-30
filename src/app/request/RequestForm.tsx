"use client";

import Image from "next/image";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { startTransition, useActionState, useEffect, useRef, useState, type ChangeEvent, type FormEvent } from "react";
import { analyzeJobPhoto, submitJobRequest, type RequestFormState } from "./actions";
import type { PhotoAssessment } from "@/lib/photoQuote";
import { DRAFT_KEY } from "@/lib/voiceText";
import { createClient } from "@/lib/supabase/client";
import { uploadPhoto } from "@/lib/uploadPhoto";
import {
  FREQUENCIES,
  PROPERTY_SIZES,
  PROPERTY_SIZE_LABELS,
  SEASONS,
  SEASON_IMAGES,
  SERVICES,
  SNOW_DEPTHS,
  TIMINGS,
  type Frequency,
  type PropertySize,
  type Season,
} from "@/lib/constants";
import { estimatePrice, formatPrice } from "@/lib/pricing";

const theme = {
  winter: {
    label: "Snow removal",
    button: "bg-sky-600 hover:bg-sky-500",
    focus: "focus:border-sky-500 focus:ring-sky-500/20",
    soft: "bg-sky-50 text-sky-700",
    accent: "text-sky-600",
    selected: "border-sky-500 bg-sky-50",
    toggleOn: "bg-sky-600",
    placeholder: "e.g. Two-car driveway plus the front walkway, about 20 cm of snow. Needs to be done before 7am.",
  },
  summer: {
    label: "Yard & landscaping",
    button: "bg-green-600 hover:bg-green-500",
    focus: "focus:border-green-500 focus:ring-green-500/20",
    soft: "bg-green-50 text-green-700",
    accent: "text-green-600",
    selected: "border-green-500 bg-green-50",
    toggleOn: "bg-green-600",
    placeholder: "e.g. Front and back lawn need mowing and edging, hedges along the fence are overgrown.",
  },
};

type Photo = { file: File; preview: string; uploadedUrl?: string };

const initialState: RequestFormState = { status: "idle" };

export default function RequestForm() {
  const [state, formAction, isPending] = useActionState(submitJobRequest, initialState);

  // Links like /request?season=summer&service=Lawn%20mowing pre-select the season and service
  const searchParams = useSearchParams();
  const initialSeason: Season = searchParams.get("season") === "summer" ? "summer" : "winter";
  const requestedService = searchParams.get("service") ?? "";

  const [season, setSeason] = useState<Season>(initialSeason);
  const [service, setService] = useState(
    SERVICES[initialSeason].includes(requestedService) ? requestedService : SERVICES[initialSeason][0]
  );
  const [timing, setTiming] = useState(TIMINGS[0]);
  const [propertySize, setPropertySize] = useState<PropertySize>("medium");
  const [frequency, setFrequency] = useState<Frequency>("one-time");
  const [snowDepth, setSnowDepth] = useState(SNOW_DEPTHS[1].value);
  const [instantBook, setInstantBook] = useState(false);
  const [location, setLocation] = useState("");
  const [details, setDetails] = useState("");
  const [contactName, setContactName] = useState("");
  const [contactEmail, setContactEmail] = useState("");
  const [photo, setPhoto] = useState<Photo | null>(null);
  const [photoError, setPhotoError] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);
  // AI photo quote
  const [ai, setAi] = useState<{ status: "idle" | "loading" | "done" | "error"; result?: PhotoAssessment; message?: string; applied?: boolean }>({
    status: "idle",
  });
  const [dismissedToken, setDismissedToken] = useState<string | undefined>();
  const [edited, setEdited] = useState<string[]>([]); // fields changed since the last submit

  const [signedIn, setSignedIn] = useState(false);
  const [hasCard, setHasCard] = useState(false);

  // If the user is logged in, fill in their name and email for them
  useEffect(() => {
    createClient()
      .auth.getUser()
      .then(({ data }) => {
        const user = data.user;
        if (!user) return;
        setSignedIn(true);
        setContactEmail((current) => current || user.email || "");
        setContactName((current) => current || String(user.user_metadata?.full_name ?? ""));
        return createClient().from("stripe_customers").select("has_payment_method").maybeSingle();
      })
      .then((result) => {
        if (result?.data?.has_payment_method) setHasCard(true);
      });
  }, []);

  // Request started with voice booking on the homepage: fill the form in from it (once)
  const [fromVoice, setFromVoice] = useState(false);
  useEffect(() => {
    let raw: string | null = null;
    try {
      raw = localStorage.getItem(DRAFT_KEY);
      localStorage.removeItem(DRAFT_KEY);
    } catch {
      return;
    }
    if (!raw) return;
    Promise.resolve().then(() => {
      try {
        const d = JSON.parse(raw) as {
          season?: Season; service?: string; propertySize?: PropertySize; timing?: string;
          location?: string; snowDepthCm?: number | null; notes?: string; savedAt?: number;
        };
        if (!d.savedAt || Date.now() - d.savedAt > 24 * 60 * 60 * 1000) return; // ignore old drafts
        const nextSeason: Season = d.season === "summer" ? "summer" : "winter";
        setSeason(nextSeason);
        if (d.service && SERVICES[nextSeason].includes(d.service)) setService(d.service);
        if (d.propertySize && PROPERTY_SIZES.includes(d.propertySize)) setPropertySize(d.propertySize);
        if (d.timing && TIMINGS.includes(d.timing)) setTiming(d.timing);
        if (d.location) setLocation(d.location);
        if (d.snowDepthCm) setSnowDepth(d.snowDepthCm);
        if (d.notes) setDetails(d.notes);
        setFromVoice(true);
      } catch {
        // bad draft: ignore it
      }
    });
  }, []);

  const cameraInput = useRef<HTMLInputElement>(null);
  const uploadInput = useRef<HTMLInputElement>(null);

  const t = theme[season];
  const depthMatters = season === "winter" && service !== "Salting & de-icing";
  // Live upfront price, recalculated on every change (the server recalculates it again on submit)
  const estimate = estimatePrice({
    season,
    service,
    propertySize,
    frequency,
    timing,
    snowDepthCm: depthMatters ? snowDepth : null,
  });
  const busy = uploading || isPending;
  // Hide a field's error as soon as the user starts fixing it
  const errors: NonNullable<RequestFormState["fieldErrors"]> =
    state.status === "error"
      ? Object.fromEntries(Object.entries(state.fieldErrors ?? {}).filter(([field]) => !edited.includes(field)))
      : {};
  const markEdited = (field: string) => setEdited((prev) => (prev.includes(field) ? prev : [...prev, field]));
  const showSuccess = state.status === "success" && state.token !== dismissedToken;

  const inputClass = (hasError?: string) =>
    `w-full rounded-xl border bg-white px-4 py-3 text-slate-900 outline-none transition placeholder:text-slate-400 focus:ring-4 ${
      hasError ? "border-red-400 focus:border-red-500 focus:ring-red-500/20" : `border-slate-200 ${t.focus}`
    }`;

  function changeSeason(next: Season) {
    setSeason(next);
    setAi({ status: "idle" });
    setService(SERVICES[next][0]);
  }

  function handlePhoto(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = ""; // allows picking the same photo again later
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      setPhotoError("Please choose an image file.");
      return;
    }
    if (file.size > 20 * 1024 * 1024) {
      setPhotoError("That photo is too large. Please choose one under 20 MB.");
      return;
    }
    if (photo) URL.revokeObjectURL(photo.preview);
    setPhotoError(null);
    setAi({ status: "idle" });
    setPhoto({ file, preview: URL.createObjectURL(file) });
  }

  function removePhoto() {
    if (photo) URL.revokeObjectURL(photo.preview);
    setAi({ status: "idle" });
    setPhoto(null);
    setPhotoError(null);
  }

  // Uploads the photo (once) and asks the AI to size up the job
  async function runPhotoQuote() {
    if (!photo) return;
    setAi({ status: "loading" });
    let url = photo.uploadedUrl;
    if (!url) {
      try {
        url = await uploadPhoto(photo.file);
        setPhoto({ ...photo, uploadedUrl: url });
      } catch {
        setAi({ status: "error", message: "We couldn't upload your photo. Please try again." });
        return;
      }
    }
    const result = await analyzeJobPhoto(url, season, details);
    setAi(result.ok ? { status: "done", result: result.assessment } : { status: "error", message: result.message });
  }

  function applyAiSuggestions() {
    const r = ai.result;
    if (!r) return;
    setService(r.service);
    setPropertySize(r.propertySize);
    if (r.snowDepthCm) setSnowDepth(r.snowDepthCm);
    if (!details.trim() && r.area) setDetails(`${r.area}.${r.observations.length ? " " + r.observations.join(". ") + "." : ""}`);
    setAi({ ...ai, applied: true });
  }

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setPhotoError(null);
    setEdited([]);

    let photoUrl = photo?.uploadedUrl ?? "";
    if (photo && !photoUrl) {
      setUploading(true);
      try {
        photoUrl = await uploadPhoto(photo.file);
        setPhoto({ ...photo, uploadedUrl: photoUrl }); // don't re-upload if the form needs fixing
      } catch {
        setPhotoError("We couldn't upload your photo. Try a different photo, or remove it to continue.");
        setUploading(false);
        return;
      }
      setUploading(false);
    }

    const formData = new FormData();
    formData.set("season", season);
    formData.set("service", service);
    formData.set("timing", timing);
    formData.set("location", location);
    formData.set("details", details);
    formData.set("contact_name", contactName);
    formData.set("contact_email", contactEmail);
    formData.set("photo_url", photoUrl);
    formData.set("property_size", propertySize);
    formData.set("frequency", frequency);
    if (depthMatters) formData.set("snow_depth_cm", String(snowDepth));
    formData.set("instant_book", String(signedIn && hasCard && instantBook));
    startTransition(() => formAction(formData));
  }

  function startNewRequest() {
    setDismissedToken(state.token);
    setLocation("");
    setDetails("");
    removePhoto();
  }

  return (
    <main className="min-h-screen bg-slate-50 text-slate-900">
      {/* ---------- Photo header ---------- */}
      <section className="relative isolate overflow-hidden pb-28">
        {SEASONS.map((s) => (
          <Image
            key={s}
            src={SEASON_IMAGES[s]}
            alt=""
            fill
            priority
            sizes="100vw"
            className={`-z-20 object-cover transition-opacity duration-700 ${season === s ? "opacity-100" : "opacity-0"}`}
          />
        ))}
        <div className="absolute inset-0 -z-10 bg-slate-950/65" />

        <header className="mx-auto flex max-w-5xl items-center justify-between px-6 py-6">
          <Link href="/" className="text-2xl font-bold tracking-tight text-white">
            Seasonly
          </Link>
          <Link
            href={signedIn ? "/dashboard" : "/login?next=/request"}
            className="text-sm font-medium text-white/80 hover:text-white"
          >
            {signedIn ? "My dashboard" : "Log in"}
          </Link>
        </header>

        <div className="mx-auto max-w-5xl px-6 pt-6">
          <h1 className="text-4xl font-bold tracking-tight text-white md:text-5xl">Request a job</h1>
          <p className="mt-3 max-w-xl text-lg text-white/80">
            Tell us what you need. It takes about a minute, and it&apos;s free.
          </p>
        </div>
      </section>

      {/* ---------- Form + sidebar ---------- */}
      <div className="relative mx-auto -mt-20 grid max-w-5xl gap-6 px-6 pb-20 lg:grid-cols-[1fr_300px]">
        <div className="rounded-3xl bg-white p-6 shadow-xl ring-1 ring-slate-100 md:p-8">
          {showSuccess ? (
            /* ---------- Success ---------- */
            <div>
              <div className={`flex h-14 w-14 items-center justify-center rounded-full text-2xl ${t.soft}`}>✓</div>
              <h2 className="mt-5 text-2xl font-bold">
                {state.bookedWith ? `Booked with ${state.bookedWith}!` : "Request received!"}
              </h2>
              <p className="mt-2 text-slate-600">
                {state.bookedWith
                  ? `Thanks, ${contactName.split(" ")[0]}. ${state.bookedWith} accepted your job at the upfront price. You'll find their details in your dashboard.`
                  : `Thanks, ${contactName.split(" ")[0]}. Your ${t.label.toLowerCase()} request is saved. Local companies near ${location} will be able to send you quotes.`}
              </p>
              {state.instantBookTried && !state.bookedWith && (
                <p className="mt-3 rounded-xl bg-amber-50 px-4 py-3 text-sm text-amber-800">
                  No instant-book company was free in your area right now, so we sent it out for quotes instead.
                </p>
              )}
              {state.estimate && (
                <p className="mt-4 text-sm text-slate-600">
                  Upfront estimate:{" "}
                  <strong className={t.accent}>
                    {formatPrice(state.estimate.low)} – {formatPrice(state.estimate.high)}
                  </strong>
                </p>
              )}

              <dl className="mt-6 grid gap-4 rounded-2xl bg-slate-50 p-5 sm:grid-cols-2">
                <div>
                  <dt className="text-xs uppercase tracking-wide text-slate-400">Service</dt>
                  <dd className="mt-1 font-medium">{service}</dd>
                </div>
                <div>
                  <dt className="text-xs uppercase tracking-wide text-slate-400">When</dt>
                  <dd className="mt-1 font-medium">{timing}</dd>
                </div>
                <div className="sm:col-span-2">
                  <dt className="text-xs uppercase tracking-wide text-slate-400">Details</dt>
                  <dd className="mt-1 font-medium">{details}</dd>
                </div>
              </dl>
              {photo && (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={photo.preview} alt="Your job" className="mt-4 h-48 w-full rounded-2xl object-cover" />
              )}

              <div className="mt-8 flex flex-wrap gap-3">
                <button
                  onClick={startNewRequest}
                  className={`rounded-full px-6 py-3 font-semibold text-white transition ${t.button}`}
                >
                  Submit another request
                </button>
                <Link
                  href={signedIn ? "/dashboard" : "/"}
                  className="rounded-full px-6 py-3 font-semibold text-slate-700 ring-1 ring-slate-200 hover:bg-slate-50"
                >
                  {signedIn ? "View in my dashboard" : "Back to home"}
                </Link>
              </div>
            </div>
          ) : (
            /* ---------- Form ---------- */
            <form onSubmit={handleSubmit} noValidate className="space-y-7">
              {fromVoice && (
                <p className="rounded-2xl bg-violet-50 px-4 py-3 text-sm font-medium text-violet-900 ring-1 ring-violet-100">
                  🎙️ We filled this in from your voice request. Check the details, then send it to local crews.
                </p>
              )}
              {state.status === "error" && state.message && (
                <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-medium text-red-700">
                  {state.message}
                </div>
              )}

              {/* Season */}
              <div className="grid grid-cols-2 gap-2 rounded-2xl bg-slate-100 p-1.5">
                {SEASONS.map((s) => (
                  <button
                    type="button"
                    key={s}
                    onClick={() => changeSeason(s)}
                    className={`rounded-xl px-4 py-3 text-sm font-semibold transition md:text-base ${
                      season === s ? `${theme[s].button} text-white shadow` : "text-slate-600 hover:text-slate-900"
                    }`}
                  >
                    {theme[s].label}
                  </button>
                ))}
              </div>

              {/* The job */}
              <fieldset className="space-y-5">
                <legend className="text-lg font-semibold">The job</legend>

                <div className="grid gap-5 sm:grid-cols-2">
                  <label className="block">
                    <span className="mb-2 block text-sm font-medium text-slate-700">Service</span>
                    <select value={service} onChange={(e) => { setService(e.target.value); markEdited("service"); }} className={inputClass(errors.service)}>
                      {SERVICES[season].map((s) => (
                        <option key={s}>{s}</option>
                      ))}
                    </select>
                    {errors.service && <span className="mt-1.5 block text-sm text-red-600">{errors.service}</span>}
                  </label>

                  <label className="block">
                    <span className="mb-2 block text-sm font-medium text-slate-700">When do you need it?</span>
                    <select value={timing} onChange={(e) => { setTiming(e.target.value); markEdited("timing"); }} className={inputClass(errors.timing)}>
                      {TIMINGS.map((x) => (
                        <option key={x}>{x}</option>
                      ))}
                    </select>
                    {errors.timing && <span className="mt-1.5 block text-sm text-red-600">{errors.timing}</span>}
                  </label>
                </div>

                <label className="block">
                  <span className="mb-2 block text-sm font-medium text-slate-700">Location</span>
                  <input
                    value={location}
                    onChange={(e) => { setLocation(e.target.value); markEdited("location"); }}
                    placeholder="City or postal code"
                    autoComplete="postal-code"
                    className={inputClass(errors.location)}
                  />
                  {errors.location && <span className="mt-1.5 block text-sm text-red-600">{errors.location}</span>}
                </label>

                <label className="block">
                  <span className="mb-2 block text-sm font-medium text-slate-700">Describe the job</span>
                  <textarea
                    rows={4}
                    value={details}
                    onChange={(e) => { setDetails(e.target.value); markEdited("details"); }}
                    placeholder={t.placeholder}
                    className={inputClass(errors.details)}
                  />
                  <span className="mt-1.5 flex justify-between text-sm">
                    <span className="text-red-600">{errors.details}</span>
                    <span className="text-slate-400">{details.length}/1000</span>
                  </span>
                </label>
              </fieldset>

              {/* Size & schedule */}
              <fieldset className="space-y-5">
                <legend className="text-lg font-semibold">Size &amp; schedule</legend>

                <div>
                  <span className="mb-2 block text-sm font-medium text-slate-700">Property size</span>
                  <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                    {PROPERTY_SIZES.map((size) => (
                      <button
                        type="button"
                        key={size}
                        onClick={() => setPropertySize(size)}
                        aria-pressed={propertySize === size}
                        className={`rounded-xl border-2 p-3 text-left transition ${
                          propertySize === size ? t.selected : "border-slate-200 hover:border-slate-300"
                        }`}
                      >
                        <span className="block text-sm font-semibold">{PROPERTY_SIZE_LABELS[season][size].label}</span>
                        <span className="mt-0.5 block text-xs leading-snug text-slate-500">
                          {PROPERTY_SIZE_LABELS[season][size].hint}
                        </span>
                      </button>
                    ))}
                  </div>
                </div>

                {depthMatters && (
                  <label className="block">
                    <span className="mb-2 block text-sm font-medium text-slate-700">How much snow?</span>
                    <select
                      value={snowDepth}
                      onChange={(e) => setSnowDepth(Number(e.target.value))}
                      className={inputClass()}
                    >
                      {SNOW_DEPTHS.map((d) => (
                        <option key={d.value} value={d.value}>
                          {d.label}
                        </option>
                      ))}
                    </select>
                  </label>
                )}

                <div>
                  <span className="mb-2 block text-sm font-medium text-slate-700">How often?</span>
                  <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                    {FREQUENCIES.map((f) => (
                      <button
                        type="button"
                        key={f.value}
                        onClick={() => setFrequency(f.value)}
                        aria-pressed={frequency === f.value}
                        className={`rounded-xl border-2 p-3 text-left transition ${
                          frequency === f.value ? t.selected : "border-slate-200 hover:border-slate-300"
                        }`}
                      >
                        <span className="block text-sm font-semibold">{f.label}</span>
                        <span className="mt-0.5 block text-xs text-slate-500">{f.hint}</span>
                      </button>
                    ))}
                  </div>
                </div>
              </fieldset>

              {/* Photo */}
              <fieldset>
                <legend className="text-lg font-semibold">
                  Photo <span className="text-sm font-normal text-slate-400">(optional, but recommended)</span>
                </legend>

                <div className="mt-3">
                  {photo ? (
                    <div className="relative overflow-hidden rounded-2xl ring-1 ring-slate-200">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={photo.preview} alt="Your job photo" className="h-64 w-full object-cover" />
                      <div className="absolute right-3 top-3 flex gap-2">
                        <button
                          type="button"
                          onClick={() => uploadInput.current?.click()}
                          className="rounded-full bg-white/95 px-4 py-2 text-sm font-semibold text-slate-800 shadow hover:bg-white"
                        >
                          Replace
                        </button>
                        <button
                          type="button"
                          onClick={removePhoto}
                          className="rounded-full bg-white/95 px-4 py-2 text-sm font-semibold text-red-600 shadow hover:bg-white"
                        >
                          Remove
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div className="rounded-2xl border-2 border-dashed border-slate-200 px-6 py-8 text-center">
                      <p className="font-medium">Add a photo of your {season === "winter" ? "driveway or walkway" : "yard"}</p>
                      <p className="mt-1 text-sm text-slate-500">
                        Photos help companies understand the job and give more accurate prices.
                      </p>
                      <div className="mt-5 flex flex-wrap justify-center gap-3">
                        <button
                          type="button"
                          onClick={() => cameraInput.current?.click()}
                          className={`rounded-full px-5 py-2.5 text-sm font-semibold text-white transition ${t.button}`}
                        >
                          Take photo
                        </button>
                        <button
                          type="button"
                          onClick={() => uploadInput.current?.click()}
                          className="rounded-full bg-white px-5 py-2.5 text-sm font-semibold text-slate-800 ring-1 ring-slate-200 transition hover:bg-slate-50"
                        >
                          Upload from device
                        </button>
                      </div>
                    </div>
                  )}
                  {photoError && <p className="mt-2 text-sm text-red-600">{photoError}</p>}

                  {/* ---------- AI photo quote ---------- */}
                  {photo && (
                    <div className="mt-4 rounded-2xl bg-gradient-to-br from-violet-50 to-sky-50 p-5 ring-1 ring-violet-100">
                      {ai.status === "idle" && (
                        <div className="flex flex-wrap items-center justify-between gap-3">
                          <div>
                            <p className="font-semibold text-violet-900">✨ Let AI size up the job</p>
                            <p className="text-sm text-violet-900/70">We&apos;ll suggest the service, size{season === "winter" ? " and snow depth" : ""} from your photo.</p>
                          </div>
                          <button
                            type="button"
                            onClick={runPhotoQuote}
                            className="rounded-full bg-violet-600 px-5 py-2.5 text-sm font-semibold text-white shadow hover:bg-violet-500"
                          >
                            ✨ Get AI estimate
                          </button>
                        </div>
                      )}

                      {ai.status === "loading" && (
                        <p className="flex items-center gap-3 text-sm font-medium text-violet-900">
                          <span className="h-4 w-4 animate-spin rounded-full border-2 border-violet-300 border-t-violet-700" />
                          Looking at your photo…
                        </p>
                      )}

                      {ai.status === "error" && (
                        <div className="flex flex-wrap items-center justify-between gap-3">
                          <p className="text-sm text-red-700">{ai.message}</p>
                          <button type="button" onClick={runPhotoQuote} className="text-sm font-semibold text-violet-700 hover:text-violet-600">
                            Try again
                          </button>
                        </div>
                      )}

                      {ai.status === "done" && ai.result && (
                        ai.result.relevant ? (
                          <div className="space-y-3 text-sm">
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <p className="font-semibold text-violet-900">✨ What the AI sees</p>
                              <span
                                className={`rounded-full px-2.5 py-1 text-xs font-semibold ${
                                  ai.result.confidence === "high"
                                    ? "bg-green-100 text-green-800"
                                    : ai.result.confidence === "medium"
                                      ? "bg-amber-100 text-amber-800"
                                      : "bg-red-100 text-red-700"
                                }`}
                              >
                                {ai.result.confidence} confidence
                              </span>
                            </div>
                            {ai.result.summary && <p className="text-slate-700">{ai.result.summary}</p>}
                            <dl className="grid gap-2 sm:grid-cols-3">
                              <div className="rounded-xl bg-white/80 p-3">
                                <dt className="text-xs text-slate-500">Service</dt>
                                <dd className="font-semibold">{ai.result.service}</dd>
                              </div>
                              <div className="rounded-xl bg-white/80 p-3">
                                <dt className="text-xs text-slate-500">Property size</dt>
                                <dd className="font-semibold">{PROPERTY_SIZE_LABELS[season][ai.result.propertySize].label}</dd>
                              </div>
                              <div className="rounded-xl bg-white/80 p-3">
                                <dt className="text-xs text-slate-500">{season === "winter" ? "Snow depth" : "Area"}</dt>
                                <dd className="font-semibold">
                                  {season === "winter"
                                    ? SNOW_DEPTHS.find((d) => d.value === ai.result?.snowDepthCm)?.label ?? "Can't tell"
                                    : ai.result.area || "—"}
                                </dd>
                              </div>
                            </dl>
                            {ai.result.observations.length > 0 && (
                              <ul className="space-y-1 text-slate-700">
                                {ai.result.observations.map((o) => (
                                  <li key={o}>• {o}</li>
                                ))}
                              </ul>
                            )}
                            {ai.result.needsSiteVisit && (
                              <p className="rounded-xl bg-amber-50 px-3 py-2 text-amber-800">
                                The photo leaves some questions, so companies may want to confirm the price on site.
                              </p>
                            )}
                            {ai.applied ? (
                              <p className="font-semibold text-green-700">✓ Applied. Your upfront price has been updated.</p>
                            ) : (
                              <button
                                type="button"
                                onClick={applyAiSuggestions}
                                className="rounded-full bg-violet-600 px-5 py-2.5 font-semibold text-white shadow hover:bg-violet-500"
                              >
                                Use these suggestions
                              </button>
                            )}
                            <p className="text-xs text-slate-500">AI suggestions can be wrong. You can still change anything above.</p>
                          </div>
                        ) : (
                          <p className="text-sm text-amber-800">
                            This photo doesn&apos;t seem to show a {season === "winter" ? "driveway, walkway or roof" : "lawn or yard"}. Try another
                            photo taken in daylight, or fill in the details yourself.
                          </p>
                        )
                      )}
                    </div>
                  )}

                  {/* Hidden file inputs. capture="environment" opens the back camera on phones. */}
                  <input ref={cameraInput} type="file" accept="image/*" capture="environment" onChange={handlePhoto} className="hidden" />
                  <input ref={uploadInput} type="file" accept="image/*" onChange={handlePhoto} className="hidden" />
                </div>
              </fieldset>

              {/* Contact */}
              <fieldset className="space-y-5">
                <legend className="text-lg font-semibold">Your contact details</legend>
                <div className="grid gap-5 sm:grid-cols-2">
                  <label className="block">
                    <span className="mb-2 block text-sm font-medium text-slate-700">Name</span>
                    <input
                      value={contactName}
                      onChange={(e) => { setContactName(e.target.value); markEdited("contact_name"); }}
                      autoComplete="name"
                      className={inputClass(errors.contact_name)}
                    />
                    {errors.contact_name && <span className="mt-1.5 block text-sm text-red-600">{errors.contact_name}</span>}
                  </label>
                  <label className="block">
                    <span className="mb-2 block text-sm font-medium text-slate-700">Email</span>
                    <input
                      type="email"
                      value={contactEmail}
                      onChange={(e) => { setContactEmail(e.target.value); markEdited("contact_email"); }}
                      autoComplete="email"
                      className={inputClass(errors.contact_email)}
                    />
                    {errors.contact_email && <span className="mt-1.5 block text-sm text-red-600">{errors.contact_email}</span>}
                  </label>
                </div>
              </fieldset>

              {/* Instant booking */}
              {signedIn && !hasCard ? (
                <p className="rounded-2xl bg-slate-50 px-4 py-3 text-sm text-slate-600">
                  Want to book instantly?{" "}
                  <Link href="/billing" className={`font-semibold ${t.accent}`}>
                    Add a payment card
                  </Link>{" "}
                  first. The price is reserved when you book and only charged after the job is done.
                </p>
              ) : signedIn ? (
                <button
                  type="button"
                  onClick={() => setInstantBook((v) => !v)}
                  aria-pressed={instantBook}
                  className={`flex w-full items-start gap-4 rounded-2xl border-2 p-4 text-left transition ${
                    instantBook ? t.selected : "border-slate-200 hover:border-slate-300"
                  }`}
                >
                  <span
                    className={`mt-0.5 flex h-6 w-11 shrink-0 items-center rounded-full p-0.5 transition ${
                      instantBook ? t.toggleOn : "bg-slate-300"
                    }`}
                  >
                    <span className={`h-5 w-5 rounded-full bg-white shadow transition ${instantBook ? "translate-x-5" : ""}`} />
                  </span>
                  <span>
                    <span className="block font-semibold">Book instantly at the upfront price</span>
                    <span className="mt-0.5 block text-sm text-slate-500">
                      We&apos;ll book the best available company that offers instant booking. If none is free, your
                      request goes out for quotes instead.
                    </span>
                  </span>
                </button>
              ) : (
                <p className="rounded-2xl bg-slate-50 px-4 py-3 text-sm text-slate-600">
                  <Link href="/login?next=/request" className={`font-semibold ${t.accent}`}>
                    Log in
                  </Link>{" "}
                  to book instantly at the upfront price and track quotes in your dashboard.
                </p>
              )}

              <button
                type="submit"
                disabled={busy}
                className={`w-full rounded-xl py-4 text-lg font-semibold text-white shadow-lg transition disabled:cursor-not-allowed disabled:opacity-70 ${t.button}`}
              >
                {uploading
                  ? "Uploading photo…"
                  : isPending
                    ? "Sending your request…"
                    : signedIn && hasCard && instantBook
                      ? "Book now"
                      : "Get quotes"}
              </button>
            </form>
          )}
        </div>

        {/* ---------- Sidebar ---------- */}
        <aside className="space-y-6 lg:sticky lg:top-24 lg:self-start">
          {/* ---------- Live upfront price ---------- */}
          {estimate && (
            <div className="rounded-3xl bg-slate-900 p-6 text-white shadow-xl">
              <p className="text-xs font-semibold uppercase tracking-wider text-white/50">Upfront estimate</p>
              <p className="mt-2 text-3xl font-bold">
                {formatPrice(estimate.low)} – {formatPrice(estimate.high)}
              </p>
              <p className="mt-1 text-sm text-white/60">{estimate.perVisit ? "per visit" : "for this job"}</p>
              <ul className="mt-5 space-y-2 border-t border-white/10 pt-4">
                {estimate.breakdown.map((line) => (
                  <li key={line.label} className="flex justify-between gap-3 text-sm">
                    <span className="text-white/60">{line.label}</span>
                    <span className="text-right text-white/90">{line.detail}</span>
                  </li>
                ))}
              </ul>
              <p className="mt-4 text-xs leading-relaxed text-white/50">
                Companies may quote within or below this range. Photos help them price accurately.
              </p>
            </div>
          )}
          <div className="rounded-3xl bg-white p-6 shadow-sm ring-1 ring-slate-100">
            <h2 className="font-semibold">What happens next</h2>
            <ol className="mt-4 space-y-4">
              {[
                "Your request is saved securely.",
                "Nearby companies offering this service can see it.",
                "Companies send quotes, and you accept the one you like. Or book instantly.",
              ].map((step, i) => (
                <li key={step} className="flex gap-3">
                  <span className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-sm font-bold ${t.soft}`}>
                    {i + 1}
                  </span>
                  <span className="text-sm leading-relaxed text-slate-600">{step}</span>
                </li>
              ))}
            </ol>
          </div>
          <div className="rounded-3xl bg-white p-6 shadow-sm ring-1 ring-slate-100">
            <h2 className="font-semibold">Tips for a better quote</h2>
            <ul className="mt-3 space-y-2 text-sm leading-relaxed text-slate-600">
              <li>• Mention the size (e.g. two-car driveway).</li>
              <li>• Add a photo taken in daylight.</li>
              <li>• Note anything tricky: steep slopes, steps, parked cars.</li>
            </ul>
          </div>
        </aside>
      </div>
    </main>
  );
}
