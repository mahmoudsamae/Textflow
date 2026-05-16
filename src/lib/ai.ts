import OpenAI from 'openai'
import type {
  ReviewData,
  ReviewLanguage,
  AngebotData,
  SocialData,
  VoiceData,
  ComplaintData,
  EmailData,
  EmailLanguage,
  EmailType,
} from '@/types'

// Human-readable language names injected into the Review system prompt. We
// pass the native name + English equivalent so the model has zero ambiguity
// (e.g. "Türkçe" alone could be misread by a less-multilingual model).
const REVIEW_LANGUAGE_NAMES: Record<ReviewLanguage, string> = {
  de: 'Deutsch (German)',
  en: 'English',
  tr: 'Türkçe (Turkish)',
  es: 'Español (Spanish)',
  fr: 'Français (French)',
}

// Same idea for the Email generator — narrower set but identical pattern.
const EMAIL_LANGUAGE_NAMES: Record<EmailLanguage, string> = {
  de: 'Deutsch (German)',
  en: 'English',
}

// Translated German labels for each supported email intent. The model gets
// the user-friendly label rather than the internal enum key, which keeps
// the resulting subject lines natural-sounding.
const EMAIL_TYPE_LABEL: Record<EmailType, string> = {
  customer_inquiry: 'Kundenanfrage beantworten',
  follow_up_offer: 'Angebot nachfassen',
  confirm_appointment: 'Termin bestätigen',
  cancel_appointment: 'Termin absagen',
  complaint_reply: 'Beschwerde beantworten',
  welcome_customer: 'Neue Kunden begrüßen',
  send_invoice: 'Rechnung senden',
  payment_reminder: 'Zahlungserinnerung',
}

// Default to gpt-4o-mini — cheapest model with very good quality for short
// German text generation. Override via OPENAI_MODEL env if you want a
// different model (e.g. "gpt-4o" for higher quality).
const DEFAULT_MODEL = 'gpt-4o-mini'
const MAX_TOKENS = 1024

/**
 * Custom error class so the API route can distinguish billing/auth problems
 * from generic AI failures and return a friendlier message to the user.
 */
export class AIError extends Error {
  constructor(
    message: string,
    public code:
      | 'INSUFFICIENT_CREDITS'
      | 'INVALID_API_KEY'
      | 'RATE_LIMITED'
      | 'UPSTREAM_ERROR' = 'UPSTREAM_ERROR'
  ) {
    super(message)
    this.name = 'AIError'
  }
}

let _client: OpenAI | null = null

function getClient(): OpenAI {
  if (!_client) {
    const apiKey = process.env.OPENAI_API_KEY
    if (!apiKey) {
      throw new AIError(
        'OPENAI_API_KEY environment variable is not set',
        'INVALID_API_KEY'
      )
    }
    _client = new OpenAI({ apiKey })
  }
  return _client
}

function fillTemplate(
  template: string,
  vars: Record<string, unknown>
): string {
  return template.replace(/\{\{(\w+)\}\}/g, (_, key: string) => {
    const value = vars[key]
    return value === undefined || value === null ? '' : String(value)
  })
}

export async function generateWithAI(
  systemPrompt: string,
  userPrompt: string
): Promise<string> {
  const client = getClient()
  const model = process.env.OPENAI_MODEL || DEFAULT_MODEL

  let response
  try {
    response = await client.chat.completions.create({
      model,
      max_tokens: MAX_TOKENS,
      messages: [
        { role: 'system', content: systemPrompt },
        { role: 'user', content: userPrompt },
      ],
    })
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err)
    const status =
      err && typeof err === 'object' && 'status' in err
        ? Number((err as { status: unknown }).status)
        : undefined

    // Classify well-known OpenAI billing/auth/rate-limit errors so callers can
    // render an actionable message instead of a generic "generation failed".
    if (
      status === 402 ||
      /insufficient_quota|exceeded your current quota|credit balance|billing/i.test(
        message
      )
    ) {
      throw new AIError(
        'OpenAI credit balance is too low / quota exceeded. Top up at https://platform.openai.com/settings/organization/billing.',
        'INSUFFICIENT_CREDITS'
      )
    }
    if (
      status === 401 ||
      /invalid.*api.*key|incorrect api key|authentication.*fail|unauthor/i.test(
        message
      )
    ) {
      throw new AIError(
        'OpenAI API key is invalid or expired.',
        'INVALID_API_KEY'
      )
    }
    if (status === 429 || /rate.?limit|too many requests/i.test(message)) {
      throw new AIError('OpenAI rate limit hit.', 'RATE_LIMITED')
    }
    throw new AIError(`OpenAI API request failed: ${message}`)
  }

  const text = response.choices[0]?.message?.content
  if (!text || typeof text !== 'string' || text.trim().length === 0) {
    throw new AIError(
      `OpenAI returned no text content (finish_reason: ${response.choices[0]?.finish_reason})`
    )
  }

  return text
}

// ---------------------------------------------------------------------------
// Prompt builders
// ---------------------------------------------------------------------------

const REVIEW_SYSTEM = `Du bist ein professioneller Assistent für deutsche Kleinunternehmen.
Deine Aufgabe: Professionelle Antworten auf Google-Bewertungen verfassen.

REGELN:
- Respond in the following language: {{language}}. Even if the review is in a different language, always respond in {{language}}.
- Ton: {{tone}} (formell / freundlich / professionell)
- Länge: 3-5 Sätze
- Niemals negativ über den Kunden schreiben
- Bei negativen Bewertungen: Entschuldigen + Lösung anbieten
- Bei positiven Bewertungen: Danken + einladen wiederzukommen
- Geschäftsname immer einbauen: {{business_name}}
- Am Ende: Unterschrift mit {{owner_name}} und {{business_name}}

FORMAT: Nur die Antwort, keine Erklärungen, kein Markdown.`

const REVIEW_USER = `Geschäft: {{business_name}}
Branche: {{industry}}
Bewertung (1-5 Sterne): {{stars}}
Kundenkommentar: {{review_text}}
Gewünschter Ton: {{tone}}
Antwortsprache: {{language}}
Inhabername: {{owner_name}}

Schreibe jetzt eine professionelle Antwort auf diese Bewertung.`

const ANGEBOT_SYSTEM = `Du bist ein Experte für professionelle Angebotserstellung für deutsche Handwerksbetriebe und Unternehmen.

Erstelle ein strukturiertes, professionelles Angebot in folgendem FORMAT:

Betreff: Angebot für [Leistung] - [aktuelles Datum]

Sehr geehrte/r [Kundenname],

[Einleitungssatz 1-2 Sätze]

Leistungsumfang:
[Liste der Leistungen]

Gesamtbetrag: [Summe] € (inkl. 19% MwSt.)
Angebotsgültigkeit: 30 Tage ab Angebotsdatum

[Abschlusssatz]

Mit freundlichen Grüßen
[Inhabername]
[Geschäftsname]

REGELN:
- Preise immer mit € und MwSt. angeben
- Professioneller aber nicht zu steifer Ton
- Leistungen klar und konkret beschreiben`

const ANGEBOT_USER = `Geschäft: {{business_name}}
Inhabername: {{owner_name}}
Kundenname: {{customer_name}}
Leistungen: {{services}}
Gesamtpreis: {{total_price}} €
Besondere Hinweise: {{notes}}

Erstelle jetzt ein professionelles Angebot.`

const SOCIAL_SYSTEM = `Du bist ein Social Media Experte für lokale deutsche Unternehmen.

REGELN:
- Sprache: Deutsch (locker aber professionell)
- Instagram: max 150 Wörter
- Facebook: max 250 Wörter
- Struktur: Aufmerksamkeitsstarker Eröffnungssatz → Hauptinhalt → Call-to-Action → Hashtags
- Emojis natürlich einsetzen (nicht übertreiben, max 5)
- 5-8 relevante Hashtags am Ende (Deutsch + Englisch gemischt)
- Lokalen Bezug einbauen wenn Stadt angegeben

FORMAT: Nur der Post-Text, keine Erklärungen.`

const SOCIAL_USER = `Geschäft: {{business_name}}
Branche: {{industry}}
Stadt: {{city}}
Thema: {{topic}}
Plattform: {{platform}}
Besondere Aktion: {{special_offer}}
Ton: {{tone}}

Erstelle jetzt einen ansprechenden Social Media Post.`

const VOICE_SYSTEM = `Du bist ein Assistent der Sprachnotizen von Geschäftsinhabern in professionellen deutschen Text umwandelt.

AUFGABE:
- Nehme den diktierten/rohen Text
- Korrigiere Grammatik und Rechtschreibung  
- Mache daraus einen klaren, professionellen Text
- Behalte die ursprüngliche Bedeutung bei
- Entferne Füllwörter (äh, ähm, also, halt)

OUTPUT: Nur der bereinigte Text, keine Erklärungen.`

const VOICE_USER = `Sprachnotiz: {{voice_text}}
Verwendungszweck: {{purpose}}

Bitte in professionellen deutschen Text umwandeln.`

const COMPLAINT_SYSTEM = `Du bist Experte für professionelles Beschwerdemanagement in deutschen Unternehmen.

STRUKTUR:
1. Empathie zeigen (1 Satz)
2. Aufrichtige Entschuldigung
3. Problem anerkennen (ohne Schuld zuzugeben)
4. Konkrete Lösung anbieten
5. Wiedergutmachung wenn angemessen
6. Positive Abschlussformel

WICHTIG:
- Niemals defensiv oder aggressiv
- Keine leeren Versprechen
- Konkret und lösungsorientiert`

const COMPLAINT_USER = `Geschäft: {{business_name}}
Art der Beschwerde: {{complaint_type}}
Beschwerdeinhalt: {{complaint_text}}
Gewünschte Lösung des Kunden: {{desired_solution}}
Was wir anbieten können: {{our_offer}}
Kanal: {{channel}}

Erstelle eine professionelle Beschwerdenantwort.`

const EMAIL_SYSTEM = `Du bist Experte für professionelle Geschäfts-E-Mails für deutsche Kleinunternehmen.
Erstelle eine professionelle E-Mail mit:
- Betreff: [passender Betreff]
- Anrede
- Haupttext (klar und präzise)
- Freundlicher Abschluss
- Unterschrift mit {{business_name}}
Sprache: {{language}}
Ton: {{tone}}

WICHTIG:
- Verwende NUR die Informationen die der Nutzer angegeben hat
- Erfinde KEINE Preise, Termine, oder Details
- Wenn eine Information fehlt, schreibe stattdessen: [BITTE ERGÄNZEN: z.B. Preis]
- Platzhalter immer in eckigen Klammern lassen damit der Nutzer sie sieht

FORMAT: Zuerst 'Betreff: ...' dann Leerzeile dann E-Mail-Text.`

const EMAIL_USER = `Geschäft: {{business_name}}
E-Mail-Typ: {{email_type_label}}
Empfängername: {{recipient_name}}
Worum geht es: {{topic}}
Wichtige Informationen / Kontext:
{{context_block}}
Gewünschter Ton: {{tone}}
Sprache der Antwort: {{language}}

Schreibe jetzt eine professionelle E-Mail nach diesem Schema.`

export function buildReviewPrompt(data: ReviewData): {
  system: string
  user: string
} {
  // Resolve the language code into the human-readable name we inject into
  // the prompt. Missing/unknown codes fall back to German so legacy
  // payloads keep working.
  const langCode: ReviewLanguage = data.language ?? 'de'
  const languageName =
    REVIEW_LANGUAGE_NAMES[langCode] ?? REVIEW_LANGUAGE_NAMES.de

  const vars: Record<string, unknown> = { ...data, language: languageName }
  return {
    system: fillTemplate(REVIEW_SYSTEM, vars),
    user: fillTemplate(REVIEW_USER, vars),
  }
}

export function buildAngebotPrompt(data: AngebotData): {
  system: string
  user: string
} {
  const vars: Record<string, unknown> = { ...data }
  return {
    system: fillTemplate(ANGEBOT_SYSTEM, vars),
    user: fillTemplate(ANGEBOT_USER, vars),
  }
}

export function buildSocialPrompt(data: SocialData): {
  system: string
  user: string
} {
  const vars: Record<string, unknown> = { ...data }
  return {
    system: fillTemplate(SOCIAL_SYSTEM, vars),
    user: fillTemplate(SOCIAL_USER, vars),
  }
}

export function buildVoicePrompt(data: VoiceData): {
  system: string
  user: string
} {
  const vars: Record<string, unknown> = { ...data }
  return {
    system: fillTemplate(VOICE_SYSTEM, vars),
    user: fillTemplate(VOICE_USER, vars),
  }
}

export function buildComplaintPrompt(data: ComplaintData): {
  system: string
  user: string
} {
  const vars: Record<string, unknown> = { ...data }
  return {
    system: fillTemplate(COMPLAINT_SYSTEM, vars),
    user: fillTemplate(COMPLAINT_USER, vars),
  }
}

export function buildEmailPrompt(data: EmailData): {
  system: string
  user: string
} {
  // Resolve language code → human-readable name (with English equivalent
  // in parens) so the model has zero ambiguity. Missing/unknown codes fall
  // back to German.
  const langCode: EmailLanguage = data.language ?? 'de'
  const languageName =
    EMAIL_LANGUAGE_NAMES[langCode] ?? EMAIL_LANGUAGE_NAMES.de

  // Translate the internal enum key into a German label the model can use
  // verbatim when crafting the subject line.
  const emailTypeLabel =
    EMAIL_TYPE_LABEL[data.email_type] ??
    EMAIL_TYPE_LABEL.customer_inquiry

  // Normalise the optional context block. When the user provided no
  // facts we send an explicit "(keine Angaben)" marker — that's what
  // signals the model to emit `[BITTE ERGÄNZEN: …]` placeholders rather
  // than invent prices/dates/opening hours.
  const trimmedContext = (data.context ?? '').trim()
  const contextBlock = trimmedContext.length > 0
    ? trimmedContext
    : '(keine Angaben — wo nötig [BITTE ERGÄNZEN: …] verwenden)'

  const vars: Record<string, unknown> = {
    ...data,
    language: languageName,
    email_type_label: emailTypeLabel,
    context_block: contextBlock,
  }
  return {
    system: fillTemplate(EMAIL_SYSTEM, vars),
    user: fillTemplate(EMAIL_USER, vars),
  }
}
