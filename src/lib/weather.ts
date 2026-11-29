// Weather engine (server-only). Uses Open-Meteo: free, no API key, good Canadian coverage.
// Results are cached in memory so dashboards don't call the weather service on every page view.

export type Place = { lat: number; lng: number; label: string };

export type Forecast = {
  place: Place;
  now: {
    temperature: number;
    feelsLike: number;
    snowDepthCm: number;
    windKmh: number;
    code: number;
  };
  days: { date: string; code: number; max: number; min: number; mean: number; snowCm: number; rainMm: number }[];
  todayIndex: number; // days before this index are the past 7 days
  hours: { time: string; temp: number; snowCm: number; precipMm: number }[];
  nowIndex: number; // index in `hours` of the current hour
};

const geoCache = new Map<string, Place | null>();
const forecastCache = new Map<string, { at: number; data: Forecast }>();
const FORECAST_TTL = 30 * 60 * 1000;

async function getJson<T>(url: string): Promise<T | null> {
  try {
    const res = await fetch(url, { cache: "no-store", signal: AbortSignal.timeout(8000) });
    return res.ok ? ((await res.json()) as T) : null;
  } catch (error) {
    console.error("Weather request failed:", (error as Error).message);
    return null;
  }
}

// Turns "Toronto", "Ottawa, ON" or "Mississauga ON" into coordinates
export async function geocode(place: string): Promise<Place | null> {
  const key = place.trim().toLowerCase();
  if (!key) return null;
  if (geoCache.has(key)) return geoCache.get(key)!;

  const candidates = [place, place.split(",")[0], place.split(/\s+/)[0]].map((c) => c.trim()).filter(Boolean);
  let found: Place | null = null;
  for (const name of [...new Set(candidates)]) {
    const data = await getJson<{ results?: { latitude: number; longitude: number; name: string; admin1?: string }[] }>(
      `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(name)}&count=1&countryCode=CA&language=en&format=json`
    );
    const hit = data?.results?.[0];
    if (hit) {
      found = { lat: hit.latitude, lng: hit.longitude, label: hit.admin1 ? `${hit.name}, ${hit.admin1}` : hit.name };
      break;
    }
  }
  geoCache.set(key, found);
  return found;
}

type OpenMeteo = {
  current: {
    time: string;
    temperature_2m: number;
    apparent_temperature: number;
    weather_code: number;
    wind_speed_10m: number;
    snow_depth: number | null;
  };
  hourly: { time: string[]; temperature_2m: number[]; snowfall: number[]; precipitation: number[] };
  daily: {
    time: string[];
    weather_code: number[];
    temperature_2m_max: number[];
    temperature_2m_min: number[];
    temperature_2m_mean: number[];
    snowfall_sum: number[];
    precipitation_sum: number[];
  };
};

export async function getForecast(place: Place): Promise<Forecast | null> {
  const key = `${place.lat.toFixed(2)},${place.lng.toFixed(2)}`;
  const cached = forecastCache.get(key);
  if (cached && Date.now() - cached.at < FORECAST_TTL) return cached.data;

  const url =
    `https://api.open-meteo.com/v1/forecast?latitude=${place.lat}&longitude=${place.lng}` +
    "&current=temperature_2m,apparent_temperature,weather_code,wind_speed_10m,snow_depth" +
    "&hourly=temperature_2m,snowfall,precipitation" +
    "&daily=weather_code,temperature_2m_max,temperature_2m_min,temperature_2m_mean,snowfall_sum,precipitation_sum" +
    "&past_days=7&forecast_days=7&timezone=auto";
  const raw = await getJson<OpenMeteo>(url);
  if (!raw?.current || !raw.hourly || !raw.daily) return null;

  const n = (v: number | null | undefined) => (typeof v === "number" && Number.isFinite(v) ? v : 0);
  const data: Forecast = {
    place,
    now: {
      temperature: n(raw.current.temperature_2m),
      feelsLike: n(raw.current.apparent_temperature),
      snowDepthCm: Math.round(n(raw.current.snow_depth) * 100),
      windKmh: n(raw.current.wind_speed_10m),
      code: n(raw.current.weather_code),
    },
    days: raw.daily.time.map((date, i) => ({
      date,
      code: n(raw.daily.weather_code[i]),
      max: n(raw.daily.temperature_2m_max[i]),
      min: n(raw.daily.temperature_2m_min[i]),
      mean: n(raw.daily.temperature_2m_mean[i]),
      snowCm: n(raw.daily.snowfall_sum[i]),
      rainMm: n(raw.daily.precipitation_sum[i]),
    })),
    todayIndex: Math.max(0, raw.daily.time.indexOf(raw.current.time.slice(0, 10))),
    hours: raw.hourly.time.map((time, i) => ({
      time,
      temp: n(raw.hourly.temperature_2m[i]),
      snowCm: n(raw.hourly.snowfall[i]),
      precipMm: n(raw.hourly.precipitation[i]),
    })),
    nowIndex: Math.max(0, raw.hourly.time.findIndex((t) => t.slice(0, 13) === raw.current.time.slice(0, 13))),
  };
  forecastCache.set(key, { at: Date.now(), data });
  return data;
}

export async function forecastFor(placeText: string) {
  const place = await geocode(placeText);
  return place ? getForecast(place) : null;
}

/* ---------------- Weather maths ---------------- */

const round1 = (v: number) => Math.round(v * 10) / 10;
const sum = (values: number[]) => values.reduce((a, b) => a + b, 0);

// Snow expected in the next `hours` hours (cm)
export const snowNext = (f: Forecast, hours = 24) =>
  round1(sum(f.hours.slice(f.nowIndex, f.nowIndex + hours).map((h) => h.snowCm)));

// Snow that fell in the last `hours` hours (cm)
export const snowPast = (f: Forecast, hours = 24) =>
  round1(sum(f.hours.slice(Math.max(0, f.nowIndex - hours), f.nowIndex).map((h) => h.snowCm)));

export const precipPast = (f: Forecast, hours = 24) =>
  round1(sum(f.hours.slice(Math.max(0, f.nowIndex - hours), f.nowIndex).map((h) => h.precipMm)));

// Freeze-thaw: it's above freezing (melting) and then drops to −2 °C or colder within 24 h,
// with snow on the ground or recent precipitation → icy driveways and sidewalks.
export function freezeThaw(f: Forecast): { risk: boolean; refreezeAt: string | null } {
  const next = f.hours.slice(f.nowIndex, f.nowIndex + 24);
  const thawIndex = next.findIndex((h) => h.temp >= 0.5);
  if (thawIndex === -1) return { risk: false, refreezeAt: null };
  const refreeze = next.slice(thawIndex).find((h) => h.temp <= -2);
  const wet = f.now.snowDepthCm > 0 || precipPast(f, 48) >= 1 || snowPast(f, 48) >= 1;
  return { risk: Boolean(refreeze && wet), refreezeAt: refreeze?.time ?? null };
}

// Grass Clock: growing degree days (base 5 °C) + rain → how fast the lawn is growing
export type GrassClock = {
  level: "dormant" | "slow" | "steady" | "fast";
  gddWeek: number;
  rainWeek: number;
  mowEveryDays: number | null;
  tips: string[];
};

export function grassClock(f: Forecast): GrassClock {
  const past = f.days.slice(Math.max(0, f.todayIndex - 7), f.todayIndex);
  const ahead = f.days.slice(f.todayIndex, f.todayIndex + 7);
  const gdd = (days: Forecast["days"]) => sum(days.map((d) => Math.max(0, d.mean - 5)));
  const gddWeek = Math.round((gdd(past) + gdd(ahead)) / 2);
  const rainWeek = round1(sum(past.map((d) => d.rainMm)));

  const level: GrassClock["level"] = gddWeek < 10 ? "dormant" : gddWeek < 35 ? "slow" : gddWeek < 70 ? "steady" : "fast";
  let mowEveryDays = { dormant: null, slow: 14, steady: 7, fast: 5 }[level] as number | null;
  if (mowEveryDays && rainWeek >= 25) mowEveryDays -= 1;

  const tips: string[] = [];
  const hotDry = ahead.some((d) => d.max >= 28) && rainWeek < 5;
  const month = Number(f.days[f.todayIndex]?.date.slice(5, 7) ?? 0);
  const mildWeek = ahead.length > 0 && ahead.every((d) => d.mean >= 8 && d.mean <= 20);

  if (level === "dormant") tips.push("Lawn is dormant. No mowing needed until it warms up.");
  if (hotDry) tips.push("Heat stress ahead: mow higher (7–8 cm) and water deeply in the early morning.");
  if (rainWeek >= 25) tips.push("Lots of rain: grass is growing fast, so mow a little more often.");
  if ((month === 4 || month === 5 || month === 9 || month === 10) && mildWeek)
    tips.push("Great week to aerate and overseed: mild temperatures help roots recover.");
  if ((month === 5 || month === 9) && level !== "dormant") tips.push("Good time to fertilize.");
  if (month === 10 || month === 11) tips.push("Fall cleanup time: rake leaves before the first snow to prevent snow mould.");
  return { level, gddWeek, rainWeek, mowEveryDays, tips };
}

// WMO weather codes → words + emoji
export function describe(code: number): { text: string; emoji: string } {
  if (code === 0) return { text: "Clear", emoji: "☀️" };
  if (code <= 2) return { text: "Partly cloudy", emoji: "⛅" };
  if (code === 3) return { text: "Cloudy", emoji: "☁️" };
  if (code === 45 || code === 48) return { text: "Fog", emoji: "🌫️" };
  if (code >= 51 && code <= 57) return { text: code >= 56 ? "Freezing drizzle" : "Drizzle", emoji: "🌦️" };
  if (code >= 61 && code <= 67) return { text: code >= 66 ? "Freezing rain" : "Rain", emoji: "🌧️" };
  if (code >= 71 && code <= 77) return { text: "Snow", emoji: "🌨️" };
  if (code >= 80 && code <= 82) return { text: "Rain showers", emoji: "🌦️" };
  if (code === 85 || code === 86) return { text: "Snow showers", emoji: "🌨️" };
  if (code >= 95) return { text: "Thunderstorm", emoji: "⛈️" };
  return { text: "—", emoji: "🌡️" };
}

// Distance between two points in km
export function distanceKm(a: { lat: number; lng: number }, b: { lat: number; lng: number }) {
  const rad = (d: number) => (d * Math.PI) / 180;
  const dLat = rad(b.lat - a.lat);
  const dLng = rad(b.lng - a.lng);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 6371 * 2 * Math.asin(Math.sqrt(h));
}

export const isWinterMonth = (date = new Date()) => [10, 11, 0, 1, 2, 3].includes(date.getMonth()); // Nov–Apr
