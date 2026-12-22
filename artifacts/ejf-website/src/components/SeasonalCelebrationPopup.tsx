import { useEffect, useMemo, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { CalendarHeart, Gift, PartyPopper, Sparkles, Volume2, VolumeX, X } from "lucide-react";

type SeasonalPhase = "christmas" | "boxing-day" | "new-year" | "welcome-2027";
type Countdown = { days: number; hours: number; minutes: number; seconds: number };
type ManagedCelebration = { id: string; name: string; event_type: string; display_style: string; title: string; message: string; badge: string; cta_label: string; cta_url: string; start_at: string; end_at: string; sound_enabled: boolean; motion_enabled: boolean; countdown_enabled: boolean; auto_dismiss_seconds?: number; theme?: { accent?: string; background?: string } };

const STORAGE_PREFIX = "ejf-seasonal-popup";
const SOUND_KEY = "ejf-seasonal-sound-enabled";
const MOTION_KEY = "ejf-seasonal-motion-enabled";
const PHASE_LABELS: Record<SeasonalPhase, string> = {
  christmas: "Christmas celebration",
  "boxing-day": "Boxing Day celebration",
  "new-year": "New Year countdown",
  "welcome-2027": "Welcome 2027",
};

function getNairobiParts(date: Date) {
  const parts = new Intl.DateTimeFormat("en-US", { timeZone: "Africa/Nairobi", year: "numeric", month: "numeric", day: "numeric", hour: "numeric", minute: "numeric", second: "numeric", hour12: false }).formatToParts(date);
  return Object.fromEntries(parts.filter((part) => part.type !== "literal").map((part) => [part.type, Number(part.value)])) as { year: number; month: number; day: number };
}

function getPhase(date: Date): SeasonalPhase {
  const nairobi = getNairobiParts(date);
  if (nairobi.year >= 2027) return "welcome-2027";
  if (nairobi.month !== 12) return "christmas";
  if (nairobi.day <= 25) return "christmas";
  if (nairobi.day === 26) return "boxing-day";
  return "new-year";
}

function getCountdown(date: Date, endAt?: string): Countdown {
  const year = getNairobiParts(date).year;
  const target = endAt ? Date.parse(endAt) : Date.UTC(year, 11, 31, 20, 59, 59, 999); // 23:59:59.999 in Africa/Nairobi (UTC+3).
  const difference = Math.max(0, target - date.getTime());
  const totalSeconds = Math.floor(difference / 1000);
  return {
    days: Math.floor(totalSeconds / 86400),
    hours: Math.floor((totalSeconds % 86400) / 3600),
    minutes: Math.floor((totalSeconds % 3600) / 60),
    seconds: totalSeconds % 60,
  };
}

function hasSeen(key: string) {
  try { return localStorage.getItem(`${STORAGE_PREFIX}-${getNairobiParts(new Date()).year}-${key}`) === "seen"; } catch { return false; }
}

function markSeen(key: string) {
  try { localStorage.setItem(`${STORAGE_PREFIX}-${getNairobiParts(new Date()).year}-${key}`, "seen"); } catch { /* Storage is optional. */ }
}

function pad(value: number) { return String(value).padStart(2, "0"); }

function readPreference(key: string, fallback: boolean) {
  try {
    const value = localStorage.getItem(key);
    return value === null ? fallback : value === "true";
  } catch { return fallback; }
}

function playCelebrationChime() {
  try {
    const AudioContextClass = window.AudioContext || (window as typeof window & { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioContextClass) return;
    const context = new AudioContextClass();
    const gain = context.createGain();
    gain.gain.setValueAtTime(0.0001, context.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.08, context.currentTime + 0.03);
    gain.gain.exponentialRampToValueAtTime(0.0001, context.currentTime + 0.7);
    gain.connect(context.destination);
    [523.25, 659.25, 783.99].forEach((frequency, index) => {
      const oscillator = context.createOscillator();
      oscillator.type = "sine";
      oscillator.frequency.value = frequency;
      oscillator.connect(gain);
      oscillator.start(context.currentTime + index * 0.08);
      oscillator.stop(context.currentTime + 0.7);
    });
    window.setTimeout(() => void context.close(), 900);
  } catch { /* Audio is optional and may be blocked by the browser. */ }
}

export default function SeasonalCelebrationPopup() {
  const [now, setNow] = useState(() => new Date());
  const [phase, setPhase] = useState<SeasonalPhase>(() => getPhase(new Date()));
  const [managedCelebration, setManagedCelebration] = useState<ManagedCelebration | null>(null);
  const [open, setOpen] = useState(false);
  const [soundEnabled, setSoundEnabled] = useState(false);
  const [motionEnabled, setMotionEnabled] = useState(true);
  const celebrationKey = managedCelebration?.id ?? phase;
  const countdown = useMemo(() => getCountdown(now, managedCelebration?.end_at), [now, managedCelebration?.end_at]);
  const isCountdown = managedCelebration?.countdown_enabled ?? phase === "new-year";
  const displayDurationMs = managedCelebration ? Math.max(0, managedCelebration.auto_dismiss_seconds ?? 30) * 1000 : (isCountdown ? 45_000 : 30_000);

  useEffect(() => {
    const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    setSoundEnabled(readPreference(SOUND_KEY, false));
    setMotionEnabled(readPreference(MOTION_KEY, !reduceMotion));
  }, []);

  useEffect(() => {
    let cancelled = false;
    const load = async () => {
      try {
        const response = await fetch("/api/celebrations/active", { cache: "no-store" });
        const data = await response.json() as { celebration?: ManagedCelebration | null };
        if (!cancelled) setManagedCelebration(data.celebration ?? null);
      } catch { if (!cancelled) setManagedCelebration(null); }
    };
    void load();
    const timer = window.setInterval(load, 60_000);
    return () => { cancelled = true; window.clearInterval(timer); };
  }, []);

  useEffect(() => {
    const timer = window.setInterval(() => {
      const nextNow = new Date();
      const nextPhase = getPhase(nextNow);
      setNow(nextNow);
      setPhase((current) => {
        if (current !== nextPhase) setOpen(true);
        return nextPhase;
      });
    }, 1000);
    return () => window.clearInterval(timer);
  }, []);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      if (!hasSeen(celebrationKey)) setOpen(true);
    }, 5_000);
    return () => window.clearTimeout(timer);
  }, [celebrationKey]);

  useEffect(() => {
    if (!open) return undefined;
    if (displayDurationMs === 0) return undefined;
    const timer = window.setTimeout(() => {
      markSeen(celebrationKey);
      setOpen(false);
    }, displayDurationMs);
    return () => window.clearTimeout(timer);
  }, [open, celebrationKey, displayDurationMs]);

  const close = () => { markSeen(celebrationKey); setOpen(false); };
  const isChristmas = managedCelebration ? managedCelebration.event_type === "christmas" : phase === "christmas";
  const isBoxingDay = managedCelebration ? managedCelebration.event_type === "boxing-day" : phase === "boxing-day";
  const isWelcome = managedCelebration ? managedCelebration.event_type === "new-year" && !isCountdown : phase === "welcome-2027";
  const badge = managedCelebration?.badge || (isChristmas ? "Christmas at EJF" : isBoxingDay ? "Boxing Day at EJF" : isCountdown ? "The year is closing" : "A new chapter begins");
  const title = managedCelebration?.title || (isChristmas ? "Warm wishes from EJF" : isBoxingDay ? "Let the celebrations continue!" : isCountdown ? "Counting down to a new year" : "Welcome, 2027");
  const message = managedCelebration?.message || (isChristmas ? "May this Christmas bring peace, dignity, and time to reconnect with the people and ideas that matter." : isBoxingDay ? "Today we celebrate community, generosity, and the shared work that carries us forward." : isCountdown ? "Thank you for being part of EJF’s journey. We are preparing to enter 2027 with renewed purpose." : "Happy New Year from the Economic Justice Forum. Together, we continue the work for equity, justice, and prosperity.");
  const accent = managedCelebration?.theme?.accent || "#d4a017";
  const background = managedCelebration?.theme?.background || (isWelcome ? "#123b3a" : "#0e1f3d");

  return (
    <AnimatePresence>
      {open && <motion.div
        key={celebrationKey}
        className="fixed inset-0 z-[10000] flex items-center justify-center overflow-hidden bg-[#061128]/85 px-4 py-6 backdrop-blur-md"
        role="dialog"
        aria-modal="true"
        aria-label={managedCelebration?.name || PHASE_LABELS[phase]}
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        transition={{ duration: 0.35 }}
      >
        <div className="relative w-full max-w-lg overflow-hidden rounded-[2rem] border border-white/20 shadow-2xl" style={{ background }}>
          <div className="absolute inset-0 opacity-40" style={{ backgroundImage: "radial-gradient(circle at 15% 10%, rgba(212,160,23,.48) 0, transparent 22%), radial-gradient(circle at 90% 85%, rgba(37,159,117,.3) 0, transparent 28%)" }} />
          <div className="pointer-events-none absolute inset-0">
            {[...Array(isBoxingDay ? 26 : 14)].map((_, index) => <span key={index} className={`absolute h-1.5 w-1.5 rounded-full ${index % 3 === 0 ? "bg-[#d4a017]" : index % 3 === 1 ? "bg-[#e95c5c]" : "bg-[#7ac7a3]"}`} style={{ left: `${(index * 37) % 100}%`, top: `${(index * 61) % 92}%`, animation: motionEnabled ? `seasonalFloat ${3 + (index % 4)}s ease-in-out ${index * 0.08}s infinite` : "none", opacity: motionEnabled ? undefined : 0.35 }} />)}
          </div>
          <button type="button" onClick={close} aria-label="Close seasonal celebration" className="absolute right-4 top-4 z-20 flex h-10 w-10 items-center justify-center rounded-full bg-white/10 text-white transition hover:bg-white/20 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#d4a017]"><X size={19} aria-hidden="true" /></button>

          <div className="relative px-6 pb-7 pt-10 text-center sm:px-10 sm:pb-9 sm:pt-12">
            <motion.div initial={{ scale: 0.7, rotate: -8 }} animate={{ scale: 1, rotate: 0 }} transition={{ type: "spring", stiffness: 180, damping: 12 }} className="mx-auto flex h-20 w-20 items-center justify-center rounded-[1.6rem] text-[#0e1f3d] shadow-xl shadow-black/20" style={{ background: accent }}>
              {isChristmas ? <Gift size={39} strokeWidth={1.7} aria-hidden="true" /> : isBoxingDay ? <PartyPopper size={39} strokeWidth={1.7} aria-hidden="true" /> : isCountdown ? <CalendarHeart size={39} strokeWidth={1.7} aria-hidden="true" /> : <Sparkles size={39} strokeWidth={1.7} aria-hidden="true" />}
            </motion.div>
            <p className="mt-5 text-xs font-bold uppercase tracking-[0.25em] text-[#f4cf73]">{badge}</p>
            <h2 className="mt-3 text-3xl font-black leading-tight text-white sm:text-4xl">{title}</h2>
            <p className="mx-auto mt-4 max-w-md text-sm leading-7 text-white/75 sm:text-base">{message}</p>

            {isCountdown ? <div className="mt-7 grid grid-cols-4 gap-2 sm:gap-3" aria-label="Countdown to the end of the year">{([['days', countdown.days], ['hours', countdown.hours], ['minutes', countdown.minutes], ['seconds', countdown.seconds]] as const).map(([label, value]) => <div key={label} className="rounded-2xl border border-white/10 bg-white/[0.09] px-2 py-3"><p className="text-2xl font-black tabular-nums text-white sm:text-3xl">{pad(value)}</p><p className="mt-1 text-[10px] font-bold uppercase tracking-widest text-white/50">{label}</p></div>)}</div> : <div className="mt-7 flex flex-wrap justify-center gap-2">{(isBoxingDay ? ["Community", "Generosity", "Celebration"] : isWelcome ? ["Equity", "Justice", "Prosperity"] : ["Peace", "Dignity", "Togetherness"]).map((item) => <span key={item} className="rounded-full border border-white/15 bg-white/[0.08] px-3 py-1.5 text-xs font-semibold text-white/80">{item}</span>)}</div>}

            <div className="mt-8 flex flex-col items-center gap-3 sm:flex-row sm:justify-center"><button type="button" onClick={() => { if (soundEnabled) playCelebrationChime(); if (managedCelebration?.cta_url) window.location.assign(managedCelebration.cta_url); else close(); }} className="inline-flex w-full items-center justify-center rounded-xl bg-[#d4a017] px-5 py-3 text-sm font-bold text-[#08152f] transition hover:bg-[#edc55b] sm:w-auto">{managedCelebration?.cta_label || (isWelcome ? "Begin the year with EJF" : "Continue to EJF")}</button><button type="button" onClick={close} className="w-full rounded-xl px-5 py-3 text-sm font-semibold text-white/65 transition hover:bg-white/10 hover:text-white sm:w-auto">Close</button></div>
            <div className="mt-5 flex flex-wrap items-center justify-center gap-2"><button type="button" aria-pressed={soundEnabled} onClick={() => { const next = !soundEnabled; setSoundEnabled(next); try { localStorage.setItem(SOUND_KEY, String(next)); } catch {} if (next) playCelebrationChime(); }} className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-white/[0.07] px-3 py-1.5 text-[11px] font-semibold text-white/70 transition hover:bg-white/15 hover:text-white">{soundEnabled ? <Volume2 size={13} aria-hidden="true" /> : <VolumeX size={13} aria-hidden="true" />} Sound {soundEnabled ? "on" : "off"}</button><button type="button" aria-pressed={motionEnabled} onClick={() => { const next = !motionEnabled; setMotionEnabled(next); try { localStorage.setItem(MOTION_KEY, String(next)); } catch {} }} className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-white/[0.07] px-3 py-1.5 text-[11px] font-semibold text-white/70 transition hover:bg-white/15 hover:text-white">{motionEnabled ? "Background motion on" : "Background motion off"}</button></div>
            <p className="mt-5 text-[11px] text-white/35">This celebration will update automatically with the calendar.</p>
          </div>
        </div>
      </motion.div>}
    </AnimatePresence>
  );
}
