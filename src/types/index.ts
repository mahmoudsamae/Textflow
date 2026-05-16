export type Plan = 'free' | 'basic' | 'pro'

export type GenerationType =
  | 'review'
  | 'angebot'
  | 'social'
  | 'voice'
  | 'complaint'
  | 'email'
  | 'whatsapp'

export type Tone = 'formal' | 'friendly' | 'professional'

/**
 * Output language for the Review Generator. Defaults to `'de'` on the
 * backend when the field is omitted, so omitting it from a request keeps
 * existing call sites working.
 */
export type ReviewLanguage = 'de' | 'en' | 'tr' | 'es' | 'fr'

/**
 * Output language for the Email Generator. Currently a narrower set than
 * the Review generator on purpose — business emails are dominantly German +
 * English in our target market.
 */
export type EmailLanguage = 'de' | 'en'

/**
 * Discrete email "intents" the generator supports. Keeping these as a
 * literal union (rather than a free-text field) lets the prompt builder
 * inject a precise German label without trusting client input.
 */
export type EmailType =
  | 'customer_inquiry'
  | 'follow_up_offer'
  | 'confirm_appointment'
  | 'cancel_appointment'
  | 'complaint_reply'
  | 'welcome_customer'
  | 'send_invoice'
  | 'payment_reminder'

export type Platform = 'instagram' | 'facebook' | 'both'

export type Industry =
  | 'restaurant'
  | 'cafe'
  | 'handwerk'
  | 'salon'
  | 'einzelhandel'
  | 'dienstleistung'
  | 'other'

export interface User {
  id: string
  clerk_id: string
  email: string
  name?: string
  business_name?: string
  industry?: Industry
  city?: string
  owner_name?: string
  phone?: string
  website?: string
  description?: string
  google_business_url?: string
  logo_url?: string
  default_tone?: Tone
  plan: Plan
  generations_used: number
  generations_limit: number
  stripe_customer_id?: string
  stripe_subscription_id?: string
  subscription_status?: string
  created_at: string
}

export interface Generation {
  id: string
  user_id: string
  type: GenerationType
  input: Record<string, unknown>
  output: string
  tone?: Tone
  is_favorite: boolean
  rating?: 1 | -1
  created_at: string
}

export interface BusinessProfile {
  id: string
  user_id: string
  business_name: string
  industry: Industry
  city?: string
  owner_name?: string
  description?: string
  is_default: boolean
  created_at: string
}

// API Request/Response types
export interface GenerateRequest {
  type: GenerationType
  data:
    | ReviewData
    | AngebotData
    | SocialData
    | VoiceData
    | ComplaintData
    | EmailData
  tone?: Tone
}

export interface GenerateResponse {
  success: boolean
  output?: string
  error?: string
  generations_remaining?: number
}

export interface ReviewData {
  business_name: string
  industry: Industry
  stars: 1 | 2 | 3 | 4 | 5
  review_text: string
  tone: Tone
  owner_name: string
  /**
   * Output language for the generated reply. Optional for backwards
   * compatibility with older payloads — the prompt builder defaults to
   * `'de'` when this field is absent.
   */
  language?: ReviewLanguage
}

export interface AngebotData {
  business_name: string
  owner_name: string
  customer_name: string
  services: string
  total_price: number
  notes?: string
}

export interface SocialData {
  business_name: string
  industry: Industry
  city?: string
  topic: string
  platform: Platform
  special_offer?: string
  tone: Tone
}

export interface VoiceData {
  voice_text: string
  purpose: string
}

export interface ComplaintData {
  business_name: string
  complaint_type: string
  complaint_text: string
  desired_solution?: string
  our_offer?: string
  channel: 'email' | 'brief' | 'whatsapp'
}

export interface EmailData {
  business_name: string
  email_type: EmailType
  recipient_name: string
  topic: string
  tone: Tone
  /**
   * Output language. Optional for forward-compatibility — the prompt
   * builder defaults to `'de'` when this field is absent.
   */
  language?: EmailLanguage
  /**
   * Free-form facts the user wants the email to include verbatim — prices,
   * dates, opening hours, order numbers, etc. The system prompt instructs
   * the model to use only what's provided here and emit a
   * `[BITTE ERGÄNZEN: …]` placeholder when a needed datum is missing.
   */
  context?: string
}

export interface PlanLimits {
  free: { generations: 5; features: string[] }
  basic: { generations: -1; features: string[] } // -1 = unlimited
  pro: { generations: -1; features: string[] }
}
