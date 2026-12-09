import { useEffect, useMemo, useState } from "react";

function formatDate(value: string | null | undefined) {
  if (!value) return "";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  return date.toLocaleString("en-GB", { dateStyle: "medium", timeStyle: "short" });
}

function countdown(target: string | null | undefined) {
  if (!target) return null;
  const remaining = Math.max(0, new Date(target).getTime() - Date.now());
  const totalMinutes = Math.floor(remaining / 60_000);
  const days = Math.floor(totalMinutes / 1_440);
  const hours = Math.floor((totalMinutes % 1_440) / 60);
  const minutes = totalMinutes % 60;
  return { days, hours, minutes };
}

export default function MaintenancePage({ message, startsAt, endsAt }: { message?: string; startsAt?: string | null; endsAt?: string | null }) {
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 60_000);
    return () => window.clearInterval(timer);
  }, []);

  const remaining = useMemo(() => {
    void now;
    return countdown(endsAt);
  }, [endsAt, now]);

  return (
    <main className="min-h-screen overflow-hidden bg-[#071326] text-white relative flex items-center justify-center px-5 py-12">
      <div className="absolute inset-0 pointer-events-none" aria-hidden="true">
        <div className="absolute -top-40 -left-32 w-[34rem] h-[34rem] rounded-full bg-[#d4a017]/10 blur-3xl animate-pulse" />
        <div className="absolute -bottom-48 -right-24 w-[38rem] h-[38rem] rounded-full bg-[#2a78b8]/15 blur-3xl animate-pulse [animation-delay:1.5s]" />
        <div className="absolute inset-0 opacity-20" style={{ backgroundImage: "linear-gradient(rgba(255,255,255,.06) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,.06) 1px, transparent 1px)", backgroundSize: "48px 48px" }} />
        {[...Array(14)].map((_, index) => (
          <span key={index} className="absolute w-1 h-1 rounded-full bg-[#f5cf67] animate-ping" style={{ left: `${8 + (index * 17) % 88}%`, top: `${12 + (index * 29) % 76}%`, animationDelay: `${index * 180}ms`, animationDuration: `${2.2 + (index % 4) * 0.5}s` }} />
        ))}
      </div>

      <div className="relative z-10 w-full max-w-3xl text-center">
        <div className="flex items-center justify-center gap-3 mb-8">
          <div className="relative flex items-center justify-center w-16 h-16 rounded-2xl bg-gradient-to-br from-[#e4b83d] to-[#a87908] shadow-[0_0_50px_rgba(212,160,23,.28)] animate-[float_4s_ease-in-out_infinite]">
            <div className="absolute inset-[-8px] rounded-[1.35rem] border border-[#e4b83d]/30 animate-[spin_12s_linear_infinite]" />
            <svg className="w-9 h-9 text-white" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true">
              <path d="M12 3v4M12 17v4M3 12h4M17 12h4M5.64 5.64l2.83 2.83M15.53 15.53l2.83 2.83M18.36 5.64l-2.83 2.83M8.47 15.53l-2.83 2.83" strokeLinecap="round" />
              <circle cx="12" cy="12" r="3.5" />
            </svg>
          </div>
        </div>

        <p className="text-[#e4b83d] text-xs font-bold uppercase tracking-[0.35em] mb-4">Economic Justice Forum</p>
        <h1 className="text-4xl sm:text-6xl font-black tracking-tight leading-tight mb-5">We’re making things better.</h1>
        <div className="mx-auto mb-8 h-1 w-24 rounded-full bg-gradient-to-r from-[#d4a017] to-[#f4d477]" />
        <p className="mx-auto max-w-xl text-white/65 text-base sm:text-lg leading-relaxed whitespace-pre-line">{message || "We are carrying out important improvements to make EJF better for you. We’ll be back shortly."}</p>

        <div className="mt-10 mx-auto max-w-xl rounded-3xl border border-white/10 bg-white/[0.06] backdrop-blur-xl p-6 shadow-2xl">
          <div className="flex items-center justify-center gap-3 text-sm text-white/80">
            <span className="relative flex h-3 w-3"><span className="absolute inline-flex h-full w-full rounded-full bg-[#e4b83d] opacity-70 animate-ping" /><span className="relative inline-flex h-3 w-3 rounded-full bg-[#e4b83d]" /></span>
            Our platform is temporarily offline for scheduled improvements
          </div>
          {(startsAt || endsAt) && <div className="mt-5 grid grid-cols-1 sm:grid-cols-2 gap-3 text-left">
            {startsAt && <div className="rounded-2xl bg-black/15 border border-white/10 p-4"><p className="text-[10px] uppercase tracking-widest text-white/40 mb-1">Maintenance began</p><p className="text-sm font-semibold text-white/85">{formatDate(startsAt)}</p></div>}
            {endsAt && <div className="rounded-2xl bg-black/15 border border-white/10 p-4"><p className="text-[10px] uppercase tracking-widest text-white/40 mb-1">Expected return</p><p className="text-sm font-semibold text-white/85">{formatDate(endsAt)}</p></div>}
          </div>}
          {remaining && remaining.days + remaining.hours + remaining.minutes > 0 && <div className="mt-5 flex items-center justify-center gap-2 text-xs text-white/45">Estimated return in <strong className="text-[#f4d477]">{remaining.days}d {remaining.hours}h {remaining.minutes}m</strong></div>}
        </div>

        <div className="mt-9 flex flex-wrap items-center justify-center gap-3 text-xs text-white/35">
          <span>Improving access</span><span className="text-[#d4a017]">•</span><span>Strengthening impact</span><span className="text-[#d4a017]">•</span><span>Building economic justice</span>
        </div>
        <a href="/admin" className="inline-block mt-10 text-[11px] text-white/20 hover:text-white/60 transition-colors">Administrator access</a>
      </div>
      <style>{`@keyframes float { 0%,100% { transform: translateY(0) } 50% { transform: translateY(-8px) } }`}</style>
    </main>
  );
}
