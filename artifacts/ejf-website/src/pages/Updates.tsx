import { Link } from "wouter";
import { ejfUpdates } from "@/data/ejfUpdates";

function formatDate(value: string) {
  return new Date(`${value}T00:00:00`).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" });
}

export default function Updates() {
  return (
    <div className="min-h-screen bg-[#f7f8fb] text-[#0e1f3d]">
      <section className="relative overflow-hidden bg-[#0e1f3d] px-5 py-20 sm:py-28">
        <div className="absolute inset-0 opacity-20" style={{ backgroundImage: "radial-gradient(circle at 15% 20%, #d4a017 0, transparent 26%), radial-gradient(circle at 85% 15%, #3c8ac3 0, transparent 27%)" }} />
        <div className="absolute right-[-8rem] top-[-10rem] h-[28rem] w-[28rem] rounded-full border border-white/10 animate-[spin_24s_linear_infinite]" />
        <div className="absolute left-[-12rem] bottom-[-17rem] h-[34rem] w-[34rem] rounded-full border border-[#d4a017]/20 animate-[spin_32s_linear_infinite_reverse]" />
        <div className="relative mx-auto max-w-5xl">
          <div className="max-w-2xl">
            <p className="mb-5 text-xs font-bold uppercase tracking-[0.32em] text-[#f0c84b]">EJF updates</p>
            <h1 className="text-4xl font-black leading-tight text-white sm:text-6xl">What’s new in EJF</h1>
            <p className="mt-6 max-w-xl text-base leading-relaxed text-white/65 sm:text-lg">A clear record of the improvements that make Economic Justice Forum easier to explore, support, and take part in.</p>
          </div>
          <div className="mt-10 flex flex-wrap items-center gap-3 text-xs font-semibold text-white/50"><span className="rounded-full border border-white/15 bg-white/5 px-3 py-1.5">{ejfUpdates.length} recent improvements</span><span>Updated as EJF grows</span></div>
        </div>
      </section>

      <main className="mx-auto max-w-5xl px-5 py-14 sm:py-20">
        <div className="grid gap-6 md:grid-cols-2">
          {ejfUpdates.map((update, index) => (
            <article key={`${update.date}-${update.title}`} className={`group relative overflow-hidden rounded-3xl border border-gray-100 bg-white p-6 shadow-sm transition-all duration-300 hover:-translate-y-1 hover:shadow-xl ${index === 0 ? "md:col-span-2 md:p-8" : ""}`}>
              <div className="absolute left-0 top-0 h-full w-1" style={{ backgroundColor: update.accent }} />
              <div className="flex items-start gap-4">
                <div className="flex h-12 w-12 flex-shrink-0 items-center justify-center rounded-2xl text-xl font-bold text-white shadow-lg" style={{ background: `linear-gradient(135deg, ${update.accent}, #0e1f3d)` }}>{update.icon}</div>
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2 text-[10px] font-bold uppercase tracking-[0.18em] text-gray-400"><span style={{ color: update.accent }}>{update.category}</span><span>•</span><time dateTime={update.date}>{formatDate(update.date)}</time></div>
                  <h2 className="mt-3 text-xl font-extrabold tracking-tight text-[#0e1f3d] sm:text-2xl">{update.title}</h2>
                  <p className="mt-2 text-sm font-semibold leading-relaxed text-[#0e1f3d]/75 sm:text-base">{update.summary}</p>
                  <p className="mt-4 max-w-3xl text-sm leading-relaxed text-gray-500">{update.details}</p>
                </div>
              </div>
            </article>
          ))}
        </div>

        <section className="mt-14 rounded-3xl border border-[#d4a017]/20 bg-gradient-to-br from-[#fffaf0] to-white p-7 sm:p-10">
          <div className="flex flex-col items-start justify-between gap-6 sm:flex-row sm:items-center">
            <div><p className="text-xs font-bold uppercase tracking-[0.25em] text-[#b8891a]">Stay connected</p><h2 className="mt-2 text-2xl font-black text-[#0e1f3d]">Follow the work as it develops.</h2><p className="mt-2 max-w-xl text-sm leading-relaxed text-gray-500">Explore EJF research, events, and programmes that turn economic justice into practical action.</p></div>
            <div className="flex flex-wrap gap-3"><Link href="/research" className="rounded-xl bg-[#0e1f3d] px-5 py-3 text-sm font-bold text-white transition-colors hover:bg-[#1a3a6e]">Explore research</Link><Link href="/events" className="rounded-xl border border-[#0e1f3d]/15 bg-white px-5 py-3 text-sm font-bold text-[#0e1f3d] transition-colors hover:border-[#d4a017]">View events</Link></div>
          </div>
        </section>
      </main>
    </div>
  );
}
