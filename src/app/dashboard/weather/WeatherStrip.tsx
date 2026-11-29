import { describe, type Forecast } from "@/lib/weather";

// Next few days at a glance (server component, shared by homeowner and company dashboards)
export default function WeatherStrip({ forecast, days = 5 }: { forecast: Forecast; days?: number }) {
  const upcoming = forecast.days.slice(forecast.todayIndex, forecast.todayIndex + days);
  return (
    <div className="grid grid-cols-5 gap-2">
      {upcoming.map((day, i) => {
        const look = describe(day.code);
        const weekday = i === 0 ? "Today" : new Date(`${day.date}T12:00:00`).toLocaleDateString("en-CA", { weekday: "short" });
        return (
          <div key={day.date} className="rounded-xl bg-slate-50 px-2 py-3 text-center">
            <p className="text-xs font-semibold text-slate-500">{weekday}</p>
            <p className="mt-1 text-2xl" title={look.text}>
              {look.emoji}
            </p>
            <p className="mt-1 text-sm font-semibold">
              {Math.round(day.max)}° <span className="font-normal text-slate-400">{Math.round(day.min)}°</span>
            </p>
            {day.snowCm >= 0.5 ? (
              <p className="mt-1 text-xs font-semibold text-sky-700">❄ {Math.round(day.snowCm)} cm</p>
            ) : day.rainMm >= 1 ? (
              <p className="mt-1 text-xs font-medium text-slate-500">💧 {Math.round(day.rainMm)} mm</p>
            ) : (
              <p className="mt-1 text-xs text-slate-300">—</p>
            )}
          </div>
        );
      })}
    </div>
  );
}
