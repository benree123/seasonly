"use client";

import Image from "next/image";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { startTransition, useActionState, useEffect, useRef, useState, type ChangeEvent, type FormEvent } from "react";
import { submitJobRequest, type RequestFormState } from "./actions";
import { createClient } from "@/lib/supabase/client";
import { PHOTO_BUCKET, SEASONS, SEASON_IMAGES, SERVICES, TIMINGS, type Season } from "@/lib/constants";

const theme = {
  winter: {
    label: "Snow removal",
    button: "bg-sky-600 hover:bg-sky-500",
    focus: "focus:border-sky-500 focus:ring-sky-500/20",
    soft: "bg-sky-50 text-sky-700",
    accent: "text-sky-600",
    placeholder: "e.g. Two-car driveway plus the front walkway, about 20 cm of snow. Needs to be done before 7am.",
  },
  summer: {
    label: "Yard & landscaping",
    button: "bg-green-600 hover:bg-green-500",
    focus: "focus:border-green-500 focus:ring-green-500/20",
    soft: "bg-green-50 text-green-700",
    accent: "text-green-600",
    placeholder: "e.g. Front and back lawn need mowing and edging, hedges along the fence are overgrown.",
  },
};

type Photo = { file: File; preview: string; uploadedUrl?: string };

const initialState: RequestFormState = { status: "idle" };

// Shrinks big phone photos (often 5–10 MB) to max 1600px so uploads are fast.
async function prepareImage(file: File): Promise<Blob> {
  try {
    const bitmap = await createImageBitmap(file);
    const scale = Math.min(1, 1600 / Math.max(bitmap.width, bitmap.height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(bitmap.width * scale);
    canvas.height = Math.round(bitmap.height * scale);
    canvas.getContext("2d")?.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/jpeg", 0.85));
    return blob ?? file;
  } catch {
    return file; // browser can't read this format; upload the original
  }
}

// Uploads the photo straight from the browser to Supabase Storage and returns its public URL.
async function uploadPhoto(file: File): Promise<string> {
  const supabase = createClient();
  const image = await prepareImage(file);
  const extensions: Record<string, string> = {
    "image/jpeg": "jpg",
    "image/png": "png",
    "image/webp": "webp",
    "image/heic": "heic",
    "image/heif": "heif",
  };
  const path = `${crypto.randomUUID()}.${extensions[image.type] ?? "jpg"}`;
  const { error } = await supabase.storage
    .from(PHOTO_BUCKET)
    .upload(path, image, { contentType: image.type || "image/jpeg" });
  if (error) throw error;
  return supabase.storage.from(PHOTO_BUCKET).getPublicUrl(path).data.publicUrl;
}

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
  const [location, setLocation] = useState("");
  const [details, setDetails] = useState("");
  const [contactName, setContactName] = useState("");
  const [contactEmail, setContactEmail] = useState("");
  const [photo, setPhoto] = useState<Photo | null>(null);
  const [photoError, setPhotoError] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);
  const [dismissedToken, setDismissedToken] = useState<string | undefined>();
  const [edited, setEdited] = useState<string[]>([]); // fields changed since the last submit

  const [signedIn, setSignedIn] = useState(false);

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
      });
  }, []);

  const cameraInput = useRef<HTMLInputElement>(null);
  const uploadInput = useRef<HTMLInputElement>(null);

  const t = theme[season];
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
    setPhoto({ file, preview: URL.createObjectURL(file) });
  }

  function removePhoto() {
    if (photo) URL.revokeObjectURL(photo.preview);
    setPhoto(null);
    setPhotoError(null);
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
              <h2 className="mt-5 text-2xl font-bold">Request received!</h2>
              <p className="mt-2 text-slate-600">
                Thanks, {contactName.split(" ")[0]}. Your {t.label.toLowerCase()} request is saved. Local companies
                near {location} will be able to respond to it.
              </p>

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

              <button
                type="submit"
                disabled={busy}
                className={`w-full rounded-xl py-4 text-lg font-semibold text-white shadow-lg transition disabled:cursor-not-allowed disabled:opacity-70 ${t.button}`}
              >
                {uploading ? "Uploading photo…" : isPending ? "Sending your request…" : "Send request"}
              </button>
            </form>
          )}
        </div>

        {/* ---------- Sidebar ---------- */}
        <aside className="space-y-6">
          <div className="rounded-3xl bg-white p-6 shadow-sm ring-1 ring-slate-100">
            <h2 className="font-semibold">What happens next</h2>
            <ol className="mt-4 space-y-4">
              {[
                "Your request is saved securely.",
                "Nearby companies offering this service can see it.",
                "Companies respond with a price, and you choose who to hire.",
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
