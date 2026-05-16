import Link from 'next/link'
import {
  Sparkles,
  Star,
  FileText,
  Share2,
  Mic,
  Check,
  ArrowRight,
  PenTool,
  Wand2,
  Copy,
  Quote,
  ShieldCheck,
  Zap,
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import { PLANS } from '@/lib/stripe'
import { LandingNavbar } from '@/components/landing/LandingNavbar'

export default function LandingPage() {
  return (
    <div className="min-h-screen bg-white text-slate-900">
      <LandingNavbar />
      <main>
        <Hero />
        <Problem />
        <Features />
        <HowItWorks />
        <Pricing />
        <Testimonials />
        <FinalCTA />
      </main>
      <Footer />
    </div>
  )
}

// ---------------------------------------------------------------------------
// Hero
// ---------------------------------------------------------------------------

function Hero() {
  return (
    <section className="relative overflow-hidden">
      {/* Decorative background gradients */}
      <div
        aria-hidden
        className="pointer-events-none absolute inset-x-0 top-0 -z-10 h-[800px]"
      >
        <div className="absolute inset-0 bg-gradient-to-b from-blue-50/80 via-white to-white" />
        <div className="absolute -top-24 left-1/2 h-[500px] w-[800px] -translate-x-1/2 rounded-full bg-blue-200/40 blur-3xl" />
        <div className="absolute right-0 top-32 h-[400px] w-[400px] rounded-full bg-indigo-200/40 blur-3xl" />
      </div>

      <div className="mx-auto max-w-7xl px-4 pb-20 pt-16 sm:px-6 sm:pt-24 lg:px-8 lg:pt-28">
        <div className="mx-auto max-w-3xl text-center">
          <span className="inline-flex items-center gap-2 rounded-full border border-blue-200 bg-blue-50 px-4 py-1.5 text-xs font-semibold text-blue-700 shadow-sm">
            <Sparkles className="h-3.5 w-3.5" />
            Powered by Claude AI
          </span>

          <h1 className="mt-6 text-4xl font-bold tracking-tight text-slate-900 sm:text-5xl lg:text-6xl">
            Professionelle Texte für Ihr Geschäft —{' '}
            <span className="bg-gradient-to-r from-blue-600 to-indigo-600 bg-clip-text text-transparent">
              in Sekunden
            </span>
          </h1>

          <p className="mx-auto mt-6 max-w-2xl text-lg leading-relaxed text-slate-600">
            Google Reviews beantworten, Angebote erstellen und Social Media
            Posts — auf Deutsch, in Ihrer Stimme.
          </p>

          <div className="mt-10 flex flex-col items-center justify-center gap-3 sm:flex-row sm:gap-4">
            <Link href="/sign-up" className="w-full sm:w-auto">
              <Button
                size="lg"
                className="h-12 w-full gap-2 bg-blue-600 px-8 text-base shadow-lg shadow-blue-600/20 hover:bg-blue-700 sm:w-auto"
              >
                Kostenlos starten
                <ArrowRight className="h-4 w-4" />
              </Button>
            </Link>
            <Link href="#features" className="w-full sm:w-auto">
              <Button
                size="lg"
                variant="outline"
                className="h-12 w-full border-slate-300 px-8 text-base sm:w-auto"
              >
                Demo ansehen
              </Button>
            </Link>
          </div>

          <ul className="mt-8 flex flex-wrap items-center justify-center gap-x-6 gap-y-2 text-sm text-slate-600">
            {[
              'Keine Kreditkarte nötig',
              '5 kostenlose Generierungen',
              'Kündigung jederzeit',
            ].map((label) => (
              <li key={label} className="flex items-center gap-2">
                <Check className="h-4 w-4 text-green-600" />
                <span>{label}</span>
              </li>
            ))}
          </ul>
        </div>

        <div className="mx-auto mt-16 max-w-5xl">
          <DashboardMockup />
        </div>
      </div>
    </section>
  )
}

function DashboardMockup() {
  return (
    <div className="relative">
      {/* Glow */}
      <div
        aria-hidden
        className="absolute -inset-4 -z-10 rounded-3xl bg-gradient-to-r from-blue-500/30 via-indigo-500/20 to-purple-500/30 opacity-60 blur-2xl"
      />
      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl shadow-blue-900/10 ring-1 ring-slate-900/5">
        {/* Browser chrome */}
        <div className="flex items-center gap-2 border-b border-slate-200 bg-slate-50 px-4 py-3">
          <div className="flex gap-1.5">
            <span className="h-3 w-3 rounded-full bg-red-400" />
            <span className="h-3 w-3 rounded-full bg-amber-400" />
            <span className="h-3 w-3 rounded-full bg-green-400" />
          </div>
          <div className="ml-3 flex flex-1 items-center justify-center">
            <div className="rounded-md bg-white px-3 py-1 text-xs text-slate-500 ring-1 ring-slate-200">
              textflow.de/dashboard
            </div>
          </div>
        </div>

        {/* App body */}
        <div className="grid grid-cols-12 bg-white">
          {/* Sidebar */}
          <aside className="col-span-3 hidden flex-col gap-1 border-r border-slate-200 bg-slate-900 p-4 sm:flex">
            <div className="mb-4 flex items-center gap-2">
              <div className="flex h-7 w-7 items-center justify-center rounded-md bg-gradient-to-br from-blue-500 to-indigo-600">
                <PenTool className="h-3.5 w-3.5 text-white" />
              </div>
              <span className="text-sm font-bold text-white">TextFlow.de</span>
            </div>
            {[
              { icon: Zap, label: 'Dashboard', active: true },
              { icon: Star, label: 'Reviews' },
              { icon: FileText, label: 'Angebote' },
              { icon: Share2, label: 'Social' },
              { icon: Mic, label: 'Voice' },
            ].map(({ icon: Icon, label, active }) => (
              <div
                key={label}
                className={`flex items-center gap-2 rounded-md px-2.5 py-2 text-xs ${
                  active
                    ? 'bg-blue-600/20 text-white ring-1 ring-blue-500/40'
                    : 'text-slate-400'
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                {label}
              </div>
            ))}
          </aside>

          {/* Main */}
          <div className="col-span-12 p-5 sm:col-span-9 sm:p-6">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-sm font-semibold text-slate-900">
                  Review Antwort generieren
                </h3>
                <p className="text-xs text-slate-500">
                  Bäckerei Müller · München
                </p>
              </div>
              <span className="inline-flex items-center gap-1 rounded-full bg-blue-50 px-2.5 py-1 text-[10px] font-semibold text-blue-700">
                <Sparkles className="h-3 w-3" />
                Claude AI
              </span>
            </div>

            <div className="mt-4 grid gap-4 sm:grid-cols-2">
              <div className="rounded-lg border border-slate-200 bg-slate-50/60 p-3">
                <p className="text-[10px] font-semibold uppercase tracking-wide text-slate-500">
                  Original-Bewertung
                </p>
                <div className="mt-1 flex gap-0.5">
                  {[1, 2, 3, 4, 5].map((s) => (
                    <Star
                      key={s}
                      className="h-3 w-3 fill-amber-400 text-amber-400"
                    />
                  ))}
                </div>
                <p className="mt-2 text-xs leading-relaxed text-slate-700">
                  „Das beste Brot in München! Die Brötchen am Sonntagmorgen sind
                  ein Traum. Sehr freundliches Personal."
                </p>
              </div>

              <div className="rounded-lg border border-blue-200 bg-gradient-to-br from-blue-50 to-indigo-50 p-3">
                <p className="text-[10px] font-semibold uppercase tracking-wide text-blue-700">
                  KI-Antwort
                </p>
                <p className="mt-2 text-xs leading-relaxed text-slate-800">
                  Liebe Frau Schmidt, vielen herzlichen Dank für Ihre wunderbare
                  Bewertung! Es freut uns sehr, dass unsere Sonntagsbrötchen
                  Ihren Tag versüßen…
                </p>
                <div className="mt-3 flex items-center gap-2">
                  <span className="inline-flex items-center gap-1 rounded-md bg-white px-2 py-1 text-[10px] text-slate-700 ring-1 ring-slate-200">
                    <Copy className="h-3 w-3" />
                    Kopieren
                  </span>
                  <span className="inline-flex items-center gap-1 rounded-md bg-blue-600 px-2 py-1 text-[10px] text-white">
                    <Wand2 className="h-3 w-3" />
                    Neu generieren
                  </span>
                </div>
              </div>
            </div>

            <div className="mt-4 flex items-center gap-2">
              <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-slate-100">
                <div className="h-full w-2/3 rounded-full bg-gradient-to-r from-blue-500 to-indigo-500" />
              </div>
              <span className="text-[10px] font-medium text-slate-500">
                In 1.2s generiert
              </span>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}

// ---------------------------------------------------------------------------
// Problem
// ---------------------------------------------------------------------------

function Problem() {
  const pains = [
    {
      emoji: '😤',
      title: 'Keine Zeit für professionelle Texte',
      body: 'Sie führen ein Geschäft — nicht eine Marketing-Agentur. Trotzdem warten Reviews, Angebote und Posts.',
    },
    {
      emoji: '😰',
      title: 'Schlechtes Deutsch macht schlechten Eindruck',
      body: 'Tippfehler und holprige Formulierungen kosten Vertrauen. Und Kunden.',
    },
    {
      emoji: '💸',
      title: 'Texter kosten 100€+ pro Stunde',
      body: 'Eine Agentur ist teuer. Aber ohne professionelle Texte verlieren Sie Aufträge.',
    },
  ]

  return (
    <section className="relative overflow-hidden bg-slate-50 py-20 sm:py-28">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="mx-auto max-w-2xl text-center">
          <h2 className="text-3xl font-bold tracking-tight text-slate-900 sm:text-4xl">
            Kennen Sie das?
          </h2>
          <p className="mt-4 text-base text-slate-600">
            Drei Probleme, die fast jeden deutschen Kleinunternehmer betreffen.
          </p>
        </div>

        <div className="mt-12 grid gap-6 md:grid-cols-3">
          {pains.map((p) => (
            <div
              key={p.title}
              className="group rounded-2xl border border-slate-200 bg-white p-7 shadow-sm transition-all hover:-translate-y-1 hover:shadow-md"
            >
              <div className="flex h-14 w-14 items-center justify-center rounded-xl bg-slate-100 text-3xl transition-colors group-hover:bg-blue-50">
                {p.emoji}
              </div>
              <h3 className="mt-5 text-lg font-semibold text-slate-900">
                {p.title}
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-slate-600">
                {p.body}
              </p>
            </div>
          ))}
        </div>
      </div>
    </section>
  )
}

// ---------------------------------------------------------------------------
// Features
// ---------------------------------------------------------------------------

function Features() {
  const features = [
    {
      emoji: '⭐',
      title: 'Review Antworten',
      body: 'Reagieren Sie professionell auf jede Bewertung. Positive Reviews dankbar, negative lösungsorientiert.',
      color: 'from-amber-400 to-orange-500',
      ring: 'ring-amber-100',
      tint: 'from-amber-50 to-orange-50',
    },
    {
      emoji: '📄',
      title: 'Angebote',
      body: 'Erstellen Sie strukturierte Angebote in 30 Sekunden. Mit Leistungsbeschreibung und MwSt.',
      color: 'from-blue-500 to-indigo-500',
      ring: 'ring-blue-100',
      tint: 'from-blue-50 to-indigo-50',
    },
    {
      emoji: '📱',
      title: 'Social Media',
      body: 'Inhalte für Instagram und Facebook, die Kunden ansprechen. Mit Hashtags und Call-to-Action.',
      color: 'from-pink-500 to-rose-500',
      ring: 'ring-pink-100',
      tint: 'from-pink-50 to-rose-50',
    },
    {
      emoji: '🎤',
      title: 'Sprach-Notiz',
      body: 'Sprechen Sie — wir schreiben. Diktieren Sie Ihren Text und erhalten Sie ihn in professionellem Deutsch.',
      color: 'from-violet-500 to-purple-500',
      ring: 'ring-violet-100',
      tint: 'from-violet-50 to-purple-50',
    },
  ]

  return (
    <section id="features" className="py-20 sm:py-28">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="mx-auto max-w-2xl text-center">
          <span className="inline-flex items-center gap-2 rounded-full bg-blue-50 px-3 py-1 text-xs font-semibold text-blue-700">
            Features
          </span>
          <h2 className="mt-4 text-3xl font-bold tracking-tight text-slate-900 sm:text-4xl">
            Alles was Ihr Geschäft braucht
          </h2>
          <p className="mt-4 text-base text-slate-600">
            Vier Tools, die Ihnen jeden Tag Stunden sparen.
          </p>
        </div>

        <div className="mt-14 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
          {features.map(({ emoji, title, body, color, ring, tint }) => (
            <div
              key={title}
              className="group relative overflow-hidden rounded-2xl border border-slate-200 bg-white p-6 shadow-sm transition-all hover:-translate-y-1 hover:border-slate-300 hover:shadow-lg"
            >
              <div
                className={`flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-br ${tint} text-3xl ring-1 ${ring}`}
              >
                <span aria-hidden>{emoji}</span>
              </div>
              <h3 className="mt-5 text-lg font-semibold text-slate-900">
                {title}
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-slate-600">
                {body}
              </p>
              <div
                className={`absolute inset-x-0 bottom-0 h-1 origin-left scale-x-0 bg-gradient-to-r ${color} transition-transform duration-300 group-hover:scale-x-100`}
              />
            </div>
          ))}
        </div>
      </div>
    </section>
  )
}

// ---------------------------------------------------------------------------
// How it works
// ---------------------------------------------------------------------------

function HowItWorks() {
  const steps = [
    {
      n: '01',
      title: 'Informationen eingeben',
      body: 'Beantworten Sie ein paar einfache Fragen — Branche, Ton, Inhalt.',
      icon: PenTool,
    },
    {
      n: '02',
      title: 'KI generiert Text',
      body: 'Claude AI schreibt einen perfekten deutschen Text in Ihrer Stimme.',
      icon: Wand2,
    },
    {
      n: '03',
      title: 'Kopieren & verwenden',
      body: 'Ein Klick zum Kopieren — fertig zum Einsatz auf Ihrer Plattform.',
      icon: Copy,
    },
  ]

  return (
    <section className="relative overflow-hidden bg-gradient-to-b from-white to-slate-50 py-20 sm:py-28">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="mx-auto max-w-2xl text-center">
          <h2 className="text-3xl font-bold tracking-tight text-slate-900 sm:text-4xl">
            So einfach geht&apos;s
          </h2>
          <p className="mt-4 text-base text-slate-600">
            In drei Schritten vom leeren Blatt zum perfekten Text.
          </p>
        </div>

        <div className="relative mt-16 grid gap-8 md:grid-cols-3 md:gap-6">
          {/* Connecting line on desktop */}
          <div
            aria-hidden
            className="absolute left-0 right-0 top-7 hidden h-px bg-gradient-to-r from-transparent via-blue-200 to-transparent md:block"
          />

          {steps.map(({ n, title, body, icon: Icon }) => (
            <div key={n} className="relative flex flex-col items-center text-center">
              <div className="relative z-10 flex h-14 w-14 items-center justify-center rounded-2xl border border-blue-200 bg-white shadow-sm">
                <Icon className="h-6 w-6 text-blue-600" />
              </div>
              <span className="mt-3 text-xs font-semibold uppercase tracking-wider text-blue-600">
                Schritt {n}
              </span>
              <h3 className="mt-1 text-lg font-semibold text-slate-900">
                {title}
              </h3>
              <p className="mt-2 max-w-xs text-sm leading-relaxed text-slate-600">
                {body}
              </p>
            </div>
          ))}
        </div>
      </div>
    </section>
  )
}

// ---------------------------------------------------------------------------
// Pricing
// ---------------------------------------------------------------------------

function Pricing() {
  const planOrder = ['free', 'basic', 'pro'] as const

  return (
    <section id="pricing" className="py-20 sm:py-28">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="mx-auto max-w-2xl text-center">
          <span className="inline-flex items-center gap-2 rounded-full bg-blue-50 px-3 py-1 text-xs font-semibold text-blue-700">
            Preise
          </span>
          <h2 className="mt-4 text-3xl font-bold tracking-tight text-slate-900 sm:text-4xl">
            Einfache Preise, keine Überraschungen
          </h2>
          <p className="mt-4 text-base text-slate-600">
            Starten Sie kostenlos. Upgrade wenn Sie mehr brauchen.
          </p>
        </div>

        <div className="mt-14 grid items-stretch gap-6 md:grid-cols-3">
          {planOrder.map((key) => {
            const plan = PLANS[key]
            const isFree = key === 'free'
            const isHighlighted = key === 'basic'
            const isPro = key === 'pro'

            return (
              <div
                key={key}
                className={`relative flex flex-col rounded-2xl border-2 p-7 transition-shadow ${
                  isHighlighted
                    ? 'border-blue-500 bg-gradient-to-br from-blue-50 via-white to-indigo-50 shadow-xl shadow-blue-600/10 lg:scale-[1.03]'
                    : 'border-slate-200 bg-white shadow-sm hover:shadow-md'
                }`}
              >
                {isHighlighted && (
                  <span className="absolute -top-3 left-1/2 inline-flex -translate-x-1/2 items-center gap-1 rounded-full bg-blue-600 px-3 py-1 text-[11px] font-semibold uppercase tracking-wide text-white shadow-md">
                    <Sparkles className="h-3 w-3" />
                    Beliebteste Wahl
                  </span>
                )}

                <div>
                  <h3
                    className={`text-lg font-bold ${
                      isHighlighted ? 'text-blue-700' : 'text-slate-900'
                    }`}
                  >
                    {plan.name}
                  </h3>
                  <div className="mt-3 flex items-baseline gap-1">
                    <span className="text-5xl font-bold tracking-tight text-slate-900 tabular-nums">
                      {plan.price}€
                    </span>
                    <span className="text-sm text-slate-500">
                      {isFree ? 'für immer' : '/Monat'}
                    </span>
                  </div>
                  <p className="mt-2 text-sm text-slate-600">
                    {isFree
                      ? '5 Generierungen pro Monat'
                      : isPro
                        ? 'Für Teams und Mehrstandort-Betriebe'
                        : 'Für aktive Kleinunternehmen'}
                  </p>
                </div>

                <ul className="mt-6 flex-1 space-y-3">
                  {plan.features.map((feature) => (
                    <li
                      key={feature}
                      className="flex items-start gap-2 text-sm text-slate-700"
                    >
                      <Check
                        className={`mt-0.5 h-4 w-4 shrink-0 ${
                          isHighlighted ? 'text-blue-600' : 'text-green-600'
                        }`}
                      />
                      <span>{feature}</span>
                    </li>
                  ))}
                </ul>

                <Link href="/sign-up" className="mt-7 block">
                  <Button
                    className={`h-11 w-full gap-2 text-sm ${
                      isHighlighted
                        ? 'bg-blue-600 shadow-lg shadow-blue-600/20 hover:bg-blue-700'
                        : isFree
                          ? 'bg-slate-900 hover:bg-slate-800'
                          : 'bg-slate-900 hover:bg-slate-800'
                    }`}
                  >
                    {isFree ? 'Kostenlos starten' : 'Jetzt upgraden'}
                    <ArrowRight className="h-4 w-4" />
                  </Button>
                </Link>
              </div>
            )
          })}
        </div>

        <p className="mt-8 flex items-center justify-center gap-2 text-center text-sm text-slate-500">
          <ShieldCheck className="h-4 w-4 text-green-600" />
          Sichere Zahlung über Stripe · Jederzeit kündbar
        </p>
      </div>
    </section>
  )
}

// ---------------------------------------------------------------------------
// Testimonials
// ---------------------------------------------------------------------------

function Testimonials() {
  const items = [
    {
      quote:
        'Ich beantworte jetzt alle Google-Bewertungen — auch die negativen. TextFlow gibt mir die richtigen Worte, wenn ich emotional bin.',
      name: 'Maria Schneider',
      business: 'Salon Schneider',
      city: 'Hamburg',
      initials: 'MS',
      tone: 'from-rose-500 to-pink-500',
    },
    {
      quote:
        'Angebote sind in 30 Sekunden fertig. Was früher meinen ganzen Sonntag gekostet hat, mache ich jetzt zwischen zwei Kunden.',
      name: 'Thomas Becker',
      business: 'Becker Fliesenleger',
      city: 'Stuttgart',
      initials: 'TB',
      tone: 'from-blue-500 to-indigo-500',
    },
    {
      quote:
        'Endlich Social-Media-Posts, die nicht nach KI klingen. Meine Stammkunden kommentieren wieder häufiger.',
      name: 'Anna Weber',
      business: 'Café Sonnenblume',
      city: 'Köln',
      initials: 'AW',
      tone: 'from-amber-500 to-orange-500',
    },
  ]

  return (
    <section id="about" className="bg-slate-900 py-20 text-white sm:py-28">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="mx-auto max-w-2xl text-center">
          <span className="inline-flex items-center gap-2 rounded-full bg-white/10 px-3 py-1 text-xs font-semibold text-blue-300">
            Kundenstimmen
          </span>
          <h2 className="mt-4 text-3xl font-bold tracking-tight sm:text-4xl">
            Geliebt von deutschen Kleinunternehmern
          </h2>
          <p className="mt-4 text-base text-slate-400">
            Hunderte Geschäfte sparen täglich Zeit mit TextFlow.
          </p>
        </div>

        <div className="mt-14 grid gap-6 md:grid-cols-3">
          {items.map((t) => (
            <figure
              key={t.name}
              className="relative flex flex-col rounded-2xl border border-white/10 bg-white/5 p-7 backdrop-blur transition-colors hover:bg-white/10"
            >
              <Quote className="h-8 w-8 text-blue-400/40" />
              <blockquote className="mt-3 flex-1 text-sm leading-relaxed text-slate-200">
                „{t.quote}"
              </blockquote>
              <figcaption className="mt-6 flex items-center gap-3">
                <div
                  className={`flex h-10 w-10 items-center justify-center rounded-full bg-gradient-to-br ${t.tone} text-sm font-semibold text-white`}
                >
                  {t.initials}
                </div>
                <div>
                  <div className="text-sm font-semibold text-white">
                    {t.name}
                  </div>
                  <div className="text-xs text-slate-400">
                    {t.business} · {t.city}
                  </div>
                </div>
              </figcaption>
            </figure>
          ))}
        </div>
      </div>
    </section>
  )
}

// ---------------------------------------------------------------------------
// Final CTA
// ---------------------------------------------------------------------------

function FinalCTA() {
  return (
    <section className="relative overflow-hidden py-20 sm:py-28">
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 -z-10"
      >
        <div className="absolute inset-0 bg-gradient-to-br from-blue-600 via-indigo-600 to-violet-700" />
        <div className="absolute -left-20 -top-20 h-[400px] w-[400px] rounded-full bg-white/10 blur-3xl" />
        <div className="absolute -bottom-20 -right-20 h-[400px] w-[400px] rounded-full bg-blue-300/20 blur-3xl" />
      </div>

      <div className="mx-auto max-w-4xl px-4 text-center sm:px-6 lg:px-8">
        <h2 className="text-3xl font-bold tracking-tight text-white sm:text-5xl">
          Bereit loszulegen?
        </h2>
        <p className="mx-auto mt-4 max-w-xl text-base text-blue-100 sm:text-lg">
          Starten Sie jetzt kostenlos — 5 Generierungen geschenkt. Keine
          Kreditkarte nötig.
        </p>
        <div className="mt-10 flex flex-col items-center justify-center gap-3 sm:flex-row">
          <Link href="/sign-up">
            <Button
              size="lg"
              className="h-12 gap-2 bg-white px-10 text-base font-semibold text-blue-700 shadow-xl hover:bg-blue-50"
            >
              Jetzt kostenlos starten
              <ArrowRight className="h-4 w-4" />
            </Button>
          </Link>
          <Link href="#pricing">
            <Button
              size="lg"
              variant="ghost"
              className="h-12 px-6 text-base text-white hover:bg-white/10 hover:text-white"
            >
              Preise ansehen
            </Button>
          </Link>
        </div>
      </div>
    </section>
  )
}

// ---------------------------------------------------------------------------
// Footer
// ---------------------------------------------------------------------------

function Footer() {
  return (
    <footer className="border-t border-slate-200 bg-white py-10">
      <div className="mx-auto flex max-w-7xl flex-col items-center gap-4 px-4 sm:flex-row sm:justify-between sm:px-6 lg:px-8">
        <div className="flex items-center gap-2">
          <div className="flex h-7 w-7 items-center justify-center rounded-md bg-gradient-to-br from-blue-500 to-indigo-600">
            <PenTool className="h-3.5 w-3.5 text-white" />
          </div>
          <span className="text-sm font-semibold text-slate-700">
            TextFlow.de
          </span>
          <span className="text-sm text-slate-500">© 2025</span>
        </div>

        <nav className="flex flex-wrap items-center justify-center gap-x-6 gap-y-2 text-sm text-slate-600">
          <Link
            href="/impressum"
            className="transition-colors hover:text-slate-900"
          >
            Impressum
          </Link>
          <Link
            href="/datenschutz"
            className="transition-colors hover:text-slate-900"
          >
            Datenschutz
          </Link>
          <Link href="/agb" className="transition-colors hover:text-slate-900">
            AGB
          </Link>
        </nav>
      </div>
    </footer>
  )
}
