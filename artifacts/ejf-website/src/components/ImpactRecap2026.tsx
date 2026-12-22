import { useCallback, useEffect, useState } from "react";
import { Link } from "wouter";
import { ArrowLeft, ArrowRight, CalendarDays, Check, Sparkles } from "lucide-react";

const slides = [
  {
    eyebrow: "EJF 2026 RECAP",
    title: "A year of people, ideas, and action.",
    body: "In 2026, the Economic Justice Forum continued creating space for communities, partners, and changemakers to learn, connect, and act around the issues shaping economic life.",
    accent: "2026",
    label: "The year in focus",
  },
  {
    eyebrow: "COMMUNITY VOICES",
    title: "Listening is where meaningful action begins.",
    body: "Community dialogue helped bring lived experience into conversations about natural wealth, opportunity, accountability, climate, and the future of local economies.",
    accent: "01",
    label: "Dialogue and participation",
  },
  {
    eyebrow: "KNOWLEDGE SHARED",
    title: "Making complex issues easier to understand.",
    body: "Through insights, events, research, and practical resources, EJF supported a wider public conversation about fairer systems and more inclusive prosperity.",
    accent: "02",
    label: "Research and learning",
  },
  {
    eyebrow: "PARTNERSHIPS",
    title: "Progress grows when it is shared.",
    body: "EJF continued building relationships across communities, civil society, public institutions, and development partners who share a commitment to equity, justice, and prosperity.",
    accent: "03",
    label: "Working together",
  },
  {
    eyebrow: "LOOKING AHEAD",
    title: "Help shape a fairer 2027.",
    body: "The next chapter is a shared one. Support EJF by contributing, joining the community, attending an event, sharing a resource, or adding your voice to the conversation.",
    accent: "2027",
    label: "The work continues",
  },
];

export default function ImpactRecap2026() {
  const [current, setCurrent] = useState(0);
  const [calendarYear, setCalendarYear] = useState(() => new Date().getFullYear());
  const slide = slides[current];
  const isNewYear = calendarYear >= 2027;

  useEffect(() => {
    const timer = window.setInterval(() => setCalendarYear(new Date().getFullYear()), 60_000);
    return () => window.clearInterval(timer);
  }, []);

  const goTo = useCallback((index: number) => {
    setCurrent((index + slides.length) % slides.length);
  }, []);

  const next = useCallback(() => goTo(current + 1), [current, goTo]);
  const previous = useCallback(() => goTo(current - 1), [current, goTo]);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "ArrowRight") next();
      if (event.key === "ArrowLeft") previous();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [next, previous]);

  return (
    <section id="impact-2026" className="relative overflow-hidden bg-[#f7f4ec] px-4 py-14 sm:px-6 sm:py-20 lg:px-8">
      <div className="pointer-events-none absolute -right-24 top-10 h-72 w-72 rounded-full bg-[#d4a017]/10 blur-3xl" />
      <div className="pointer-events-none absolute -left-32 bottom-0 h-80 w-80 rounded-full bg-[#0e1f3d]/[0.06] blur-3xl" />

      <div className="relative mx-auto max-w-6xl">
        <div className={`relative overflow-hidden rounded-[2rem] px-6 py-8 text-white shadow-[0_24px_70px_rgba(8,21,47,0.22)] sm:px-10 sm:py-10 lg:px-14 ${isNewYear ? "bg-[#123b3a]" : "bg-[#0e1f3d]"}`}>
          <div className="absolute inset-0 opacity-30" style={{ backgroundImage: "radial-gradient(circle at 78% 22%, rgba(212,160,23,.45) 0, transparent 28%), radial-gradient(circle at 12% 90%, rgba(255,255,255,.12) 0, transparent 24%)" }} />
          <div className="absolute right-8 top-8 text-[#d4a017]/70 sm:right-12 sm:top-10"><Sparkles size={24} aria-hidden="true" /></div>
          <div className="relative grid items-center gap-8 lg:grid-cols-[1.1fr_.9fr]">
            <div>
              <div className="mb-4 inline-flex items-center gap-2 rounded-full border border-[#d4a017]/40 bg-[#d4a017]/10 px-3 py-1.5 text-[11px] font-bold uppercase tracking-[0.18em] text-[#f4cf73]"><CalendarDays size={13} aria-hidden="true" /> {isNewYear ? "Welcome 2027" : "EJF year-end campaign"}</div>
              <h2 className="max-w-3xl text-3xl font-bold leading-tight tracking-tight sm:text-4xl lg:text-5xl">{isNewYear ? "A new year for economic justice." : "Together, let’s build a fairer 2027."}</h2>
              <p className="mt-4 max-w-2xl text-sm leading-7 text-white/75 sm:text-base">{isNewYear ? "Happy New Year from EJF. We enter 2027 grateful for our community and ready to turn shared ideas into practical progress for equity, justice, and prosperity." : "Explore EJF’s 2026 story, then join the next chapter by supporting our work, sharing a resource, or becoming part of the community."}</p>
              <div className="mt-7 flex flex-wrap gap-3">
                <a href="#impact-2026-presentation" className="inline-flex items-center justify-center rounded-xl bg-[#d4a017] px-5 py-3 text-sm font-bold text-[#08152f] transition hover:bg-[#edc55b]">{isNewYear ? "See our 2026 journey" : "View the 2026 recap"}</a>
                <Link href="/donate" className="inline-flex items-center justify-center rounded-xl border border-white/25 bg-white/10 px-5 py-3 text-sm font-bold text-white transition hover:bg-white/20">{isNewYear ? "Start with EJF" : "Support EJF"}</Link>
              </div>
            </div>
            <div className="relative rounded-2xl border border-white/10 bg-white/[0.07] p-5 backdrop-blur-sm sm:p-6">
              <p className="text-xs font-bold uppercase tracking-[0.18em] text-[#f4cf73]">{isNewYear ? "Our 2027 welcome" : "Our shared goal"}</p>
              <div className="mt-4 grid grid-cols-2 gap-3">
                <div className="rounded-xl bg-white/[0.08] p-4"><p className="text-2xl font-bold text-white sm:text-3xl">{isNewYear ? "2027" : "KES 500K"}</p><p className="mt-1 text-xs leading-5 text-white/60">{isNewYear ? "a year of shared action" : "to support EJF’s 2027 work"}</p></div>
                <div className="rounded-xl bg-white/[0.08] p-4"><p className="text-2xl font-bold text-white sm:text-3xl">{isNewYear ? "Together" : "1,000"}</p><p className="mt-1 text-xs leading-5 text-white/60">{isNewYear ? "the community moves forward" : "new supporters by 31 Jan"}</p></div>
              </div>
              <div className="mt-5 flex items-center gap-2 text-xs text-white/60"><Check size={15} className="text-[#d4a017]" aria-hidden="true" /> {isNewYear ? "Happy New Year from the EJF team." : "Every contribution and commitment counts."}</div>
            </div>
          </div>
        </div>

        <div id="impact-2026-presentation" className="scroll-mt-24 pt-14 sm:pt-20" role="region" aria-roledescription="carousel" aria-label="EJF 2026 impact recap presentation">
          <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
            <div><p className="text-xs font-bold uppercase tracking-[0.2em] text-[#b18419]">{isNewYear ? "WELCOME TO 2027 · 2026 IN REVIEW" : "2025–2026 impact recap"}</p><h2 className="mt-2 text-3xl font-bold tracking-tight text-[#0e1f3d] sm:text-4xl">{isNewYear ? "We carry the work forward." : "A year of progress, presented."}</h2></div>
            <p className="max-w-md text-sm leading-6 text-gray-600">{isNewYear ? "Celebrate the new year with EJF, then move through the story of the community that brought us here." : "Move through the story using the controls or your keyboard arrow keys."}</p>
          </div>

          <div className="relative overflow-hidden rounded-[2rem] border border-[#0e1f3d]/10 bg-white shadow-[0_18px_50px_rgba(8,21,47,0.10)]">
            <div className="grid min-h-[360px] lg:grid-cols-[.32fr_.68fr]">
              <div className="relative flex min-h-[220px] items-end overflow-hidden bg-[#0e1f3d] p-7 sm:p-10 lg:min-h-full lg:p-12">
                <div className="absolute -right-14 -top-16 h-48 w-48 rounded-full border border-[#d4a017]/30" /><div className="absolute -right-2 -top-4 h-24 w-24 rounded-full bg-[#d4a017]/20 blur-2xl" />
                <div className="relative"><p className="text-7xl font-black tracking-tighter text-[#d4a017]/90 sm:text-8xl">{slide.accent}</p><p className="mt-4 max-w-[180px] text-xs font-bold uppercase leading-5 tracking-[0.18em] text-white/65">{slide.label}</p></div>
              </div>
              <div className="flex flex-col justify-between p-7 sm:p-10 lg:p-12">
                <div key={slide.title} className="animate-[impactFadeUp_.45s_ease-out]">
                  <p className="text-xs font-bold uppercase tracking-[0.2em] text-[#b18419]">{slide.eyebrow}</p>
                  <h3 className="mt-4 max-w-2xl text-2xl font-bold leading-tight text-[#0e1f3d] sm:text-4xl">{slide.title}</h3>
                  <p className="mt-5 max-w-2xl text-base leading-8 text-gray-600">{slide.body}</p>
                </div>
                <div className="mt-8 flex flex-wrap items-center justify-between gap-4 border-t border-gray-100 pt-5">
                  <div className="flex items-center gap-2" aria-label={`Slide ${current + 1} of ${slides.length}`}>
                    {slides.map((item, index) => <button key={item.eyebrow} onClick={() => goTo(index)} aria-label={`Go to ${item.label}`} aria-current={index === current ? "true" : undefined} className={`h-2.5 rounded-full transition-all ${index === current ? "w-8 bg-[#d4a017]" : "w-2.5 bg-[#0e1f3d]/15 hover:bg-[#d4a017]/60"}`} />)}
                  </div>
                  <div className="flex items-center gap-2"><button onClick={previous} aria-label="Previous recap slide" className="rounded-full border border-[#0e1f3d]/15 p-2.5 text-[#0e1f3d] transition hover:border-[#d4a017] hover:text-[#b18419]"><ArrowLeft size={17} /></button><button onClick={next} aria-label="Next recap slide" className="rounded-full bg-[#0e1f3d] p-2.5 text-white transition hover:bg-[#1b3768]"><ArrowRight size={17} /></button></div>
                </div>
              </div>
            </div>
          </div>

          <div className="mt-7 flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-[#d4a017]/25 bg-[#fffaf0] px-5 py-4 sm:px-6"><p className="text-sm leading-6 text-[#574615]">{isNewYear ? "Happy New Year. May 2027 be a year of shared progress, stronger voices, and fairer opportunities." : "The full recap will grow with verified stories, figures, and highlights from EJF’s work."}</p><Link href="/updates" className="text-sm font-bold text-[#0e1f3d] underline decoration-[#d4a017] decoration-2 underline-offset-4">Read EJF updates</Link></div>
        </div>
      </div>
    </section>
  );
}
