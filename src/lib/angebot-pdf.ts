import { jsPDF } from 'jspdf'

// ---------------------------------------------------------------------------
// Public types
// ---------------------------------------------------------------------------

export interface AngebotPdfProfile {
  city?: string | null
  phone?: string | null
  website?: string | null
  email?: string | null
}

export interface AngebotPdfInput {
  /** The seller (Geschäftsname) — appears prominently at the top + in footer. */
  businessName: string
  /** Used in the footer for the signature line. */
  ownerName: string
  /** Recipient label ("An: ..."). */
  customerName: string
  /** Multiline list of services, one per line. Empty lines are ignored. */
  services: string
  /**
   * Brutto / gross total (incl. 19 % MwSt). The PDF derives the net amount
   * and the MwSt automatically from this value.
   */
  totalPriceGross: number
  /** Optional free-form notes shown after the totals. */
  notes?: string
  /** Optional contact info from the user's Settings → Geschäftsprofil. */
  profile: AngebotPdfProfile
  /** Pre-computed Angebotsnummer such as "ANG-2026-001". */
  angebotNumber: string
  /** Date of the offer. Validity is auto-computed as +30 days. */
  date: Date
}

// ---------------------------------------------------------------------------
// Formatting helpers
// ---------------------------------------------------------------------------

const CURRENCY = new Intl.NumberFormat('de-DE', {
  style: 'currency',
  currency: 'EUR',
})

const DATE_FORMAT = new Intl.DateTimeFormat('de-DE', {
  day: '2-digit',
  month: '2-digit',
  year: 'numeric',
})

const MWST_RATE = 0.19

// Page geometry (A4, millimetres)
const PAGE_WIDTH = 210
const PAGE_HEIGHT = 297
const MARGIN = 20
const CONTENT_WIDTH = PAGE_WIDTH - 2 * MARGIN
const RIGHT_X = PAGE_WIDTH - MARGIN

// Colours (Tailwind slate scale)
const SLATE_900: [number, number, number] = [15, 23, 42]
const SLATE_700: [number, number, number] = [51, 65, 85]
const SLATE_600: [number, number, number] = [71, 85, 105]
const SLATE_400: [number, number, number] = [148, 163, 184]
const SLATE_300: [number, number, number] = [203, 213, 225]
const SLATE_200: [number, number, number] = [226, 232, 240]
const SLATE_100: [number, number, number] = [241, 245, 249]
const BLUE_600: [number, number, number] = [37, 99, 235]

// Safe Y-cursor before we must add a new page (leaves room for footer).
const PAGE_CONTENT_BOTTOM = PAGE_HEIGHT - 35

// ---------------------------------------------------------------------------
// Main entry point
// ---------------------------------------------------------------------------

/**
 * Build a German "Angebot" (quote) as a PDF Blob, ready to be downloaded
 * via an `<a download>` link. Throws if jsPDF can't construct the doc.
 */
export function generateAngebotPdf(input: AngebotPdfInput): Blob {
  const doc = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: 'a4',
  })

  const gross = Number.isFinite(input.totalPriceGross)
    ? input.totalPriceGross
    : 0
  const net = gross / (1 + MWST_RATE)
  const tax = gross - net

  let y = drawHeader(doc, input)
  y = drawTitleBlock(doc, input, y)
  y = drawRecipient(doc, input, y)
  y = drawServicesTable(doc, input, y)
  y = drawTotals(doc, { net, tax, gross }, y)
  y = drawValidity(doc, input.date, y)

  if (input.notes && input.notes.trim().length > 0) {
    drawNotes(doc, input.notes.trim(), y)
  }

  drawFooter(doc, input)

  return doc.output('blob')
}

// ---------------------------------------------------------------------------
// Section drawers
// ---------------------------------------------------------------------------

function drawHeader(doc: jsPDF, input: AngebotPdfInput): number {
  let y = 25

  // Business name — large, bold
  doc.setFont('helvetica', 'bold')
  doc.setFontSize(20)
  setTextColor(doc, SLATE_900)
  doc.text(input.businessName || 'Ihr Unternehmen', MARGIN, y)
  y += 6

  // Contact / address line(s)
  doc.setFont('helvetica', 'normal')
  doc.setFontSize(10)
  setTextColor(doc, SLATE_600)

  const lineOne: string[] = []
  if (input.profile.city) lineOne.push(input.profile.city)
  if (input.profile.phone) lineOne.push(`Tel: ${input.profile.phone}`)

  const lineTwo: string[] = []
  if (input.profile.email) lineTwo.push(input.profile.email)
  if (input.profile.website) lineTwo.push(input.profile.website)

  if (lineOne.length > 0) {
    doc.text(lineOne.join('  ·  '), MARGIN, y)
    y += 4.5
  }
  if (lineTwo.length > 0) {
    doc.text(lineTwo.join('  ·  '), MARGIN, y)
    y += 4.5
  }

  // Separator line
  y += 2
  setDrawColor(doc, SLATE_300)
  doc.setLineWidth(0.3)
  doc.line(MARGIN, y, RIGHT_X, y)
  y += 12

  return y
}

function drawTitleBlock(
  doc: jsPDF,
  input: AngebotPdfInput,
  startY: number
): number {
  let y = startY

  // ANGEBOT title (left)
  doc.setFont('helvetica', 'bold')
  doc.setFontSize(26)
  setTextColor(doc, SLATE_900)
  doc.text('ANGEBOT', MARGIN, y)

  // Meta (right): Angebots-Nr + Datum stacked
  doc.setFont('helvetica', 'normal')
  doc.setFontSize(10)
  setTextColor(doc, SLATE_700)
  doc.text(`Angebots-Nr.: ${input.angebotNumber}`, RIGHT_X, y - 6, {
    align: 'right',
  })
  doc.text(`Datum: ${DATE_FORMAT.format(input.date)}`, RIGHT_X, y - 1, {
    align: 'right',
  })

  y += 10
  return y
}

function drawRecipient(
  doc: jsPDF,
  input: AngebotPdfInput,
  startY: number
): number {
  let y = startY + 5

  doc.setFont('helvetica', 'normal')
  doc.setFontSize(11)
  setTextColor(doc, SLATE_600)
  doc.text('An:', MARGIN, y)

  doc.setFont('helvetica', 'bold')
  setTextColor(doc, SLATE_900)
  doc.text(input.customerName, MARGIN + 10, y)

  y += 12
  return y
}

function drawServicesTable(
  doc: jsPDF,
  input: AngebotPdfInput,
  startY: number
): number {
  let y = startY

  // Table header
  setFillColor(doc, SLATE_100)
  doc.rect(MARGIN, y, CONTENT_WIDTH, 8, 'F')
  doc.setFont('helvetica', 'bold')
  doc.setFontSize(10)
  setTextColor(doc, SLATE_900)
  doc.text('Leistung', MARGIN + 3, y + 5.5)
  doc.text('Preis', RIGHT_X - 3, y + 5.5, { align: 'right' })
  y += 8

  // Service rows — split the multiline input and lay each out as its own row
  doc.setFont('helvetica', 'normal')
  doc.setFontSize(10)
  setTextColor(doc, SLATE_700)

  const serviceLines = input.services
    .split('\n')
    .map((line) => line.trim())
    .filter((line) => line.length > 0)

  const PRICE_COL_W = 35
  const LEISTUNG_COL_W = CONTENT_WIDTH - PRICE_COL_W - 6

  if (serviceLines.length === 0) {
    // Always show at least one row so the table doesn't look empty
    serviceLines.push('Leistungen gemäß Absprache')
  }

  for (const line of serviceLines) {
    // splitTextToSize returns an array of wrapped lines.
    const wrapped = doc.splitTextToSize(line, LEISTUNG_COL_W) as string[]
    const rowHeight = Math.max(wrapped.length * 5 + 3, 8)

    // Page break if this row won't fit before the footer area.
    if (y + rowHeight > PAGE_CONTENT_BOTTOM) {
      doc.addPage()
      y = 25
    }

    doc.text(wrapped, MARGIN + 3, y + 5)
    doc.text('—', RIGHT_X - 3, y + 5, { align: 'right' })
    y += rowHeight

    // Row divider
    setDrawColor(doc, SLATE_200)
    doc.setLineWidth(0.2)
    doc.line(MARGIN, y, RIGHT_X, y)
  }

  y += 6
  return y
}

function drawTotals(
  doc: jsPDF,
  amounts: { net: number; tax: number; gross: number },
  startY: number
): number {
  let y = startY

  // Make sure the totals block fits on the current page. If not, add a page.
  if (y + 25 > PAGE_CONTENT_BOTTOM) {
    doc.addPage()
    y = 25
  }

  const labelX = RIGHT_X - 45
  const lineLeftX = labelX - 25

  doc.setFont('helvetica', 'normal')
  doc.setFontSize(10)
  setTextColor(doc, SLATE_700)

  doc.text('Nettobetrag:', labelX, y, { align: 'right' })
  doc.text(CURRENCY.format(amounts.net), RIGHT_X, y, { align: 'right' })
  y += 5

  doc.text('MwSt. (19 %):', labelX, y, { align: 'right' })
  doc.text(CURRENCY.format(amounts.tax), RIGHT_X, y, { align: 'right' })
  y += 3

  setDrawColor(doc, SLATE_400)
  doc.setLineWidth(0.4)
  doc.line(lineLeftX, y, RIGHT_X, y)
  y += 6

  doc.setFont('helvetica', 'bold')
  doc.setFontSize(12)
  setTextColor(doc, SLATE_900)
  doc.text('Gesamtbetrag:', labelX, y, { align: 'right' })
  setTextColor(doc, BLUE_600)
  doc.text(CURRENCY.format(amounts.gross), RIGHT_X, y, { align: 'right' })

  y += 14
  return y
}

function drawValidity(doc: jsPDF, date: Date, startY: number): number {
  let y = startY

  if (y + 10 > PAGE_CONTENT_BOTTOM) {
    doc.addPage()
    y = 25
  }

  const validUntil = new Date(date)
  validUntil.setDate(validUntil.getDate() + 30)

  doc.setFont('helvetica', 'normal')
  doc.setFontSize(10)
  setTextColor(doc, SLATE_700)
  doc.text(
    `Dieses Angebot ist gültig bis: ${DATE_FORMAT.format(validUntil)}.`,
    MARGIN,
    y
  )
  y += 6

  doc.setFontSize(9)
  setTextColor(doc, SLATE_400)
  doc.text(
    'Alle Preise verstehen sich als Brutto-Endbetrag inkl. 19 % MwSt.',
    MARGIN,
    y
  )
  y += 10

  return y
}

function drawNotes(doc: jsPDF, notes: string, startY: number): number {
  let y = startY

  doc.setFont('helvetica', 'bold')
  doc.setFontSize(10)
  setTextColor(doc, SLATE_900)
  doc.text('Hinweise:', MARGIN, y)
  y += 5

  doc.setFont('helvetica', 'normal')
  setTextColor(doc, SLATE_700)
  const wrapped = doc.splitTextToSize(notes, CONTENT_WIDTH) as string[]

  for (const line of wrapped) {
    if (y > PAGE_CONTENT_BOTTOM) {
      doc.addPage()
      y = 25
    }
    doc.text(line, MARGIN, y)
    y += 5
  }

  y += 5
  return y
}

/**
 * Footer is drawn on the *last* page only. We anchor it to the bottom of the
 * page so it stays put regardless of how much content sits above.
 */
function drawFooter(doc: jsPDF, input: AngebotPdfInput): void {
  const footerY = PAGE_HEIGHT - 25

  // Signature line
  setDrawColor(doc, SLATE_900)
  doc.setLineWidth(0.3)
  doc.line(MARGIN, footerY, MARGIN + 70, footerY)

  doc.setFont('helvetica', 'normal')
  doc.setFontSize(9)
  setTextColor(doc, SLATE_600)
  doc.text('Unterschrift', MARGIN, footerY + 4)

  doc.setFont('helvetica', 'bold')
  setTextColor(doc, SLATE_900)
  doc.text(input.ownerName, MARGIN, footerY + 9)

  doc.setFont('helvetica', 'normal')
  setTextColor(doc, SLATE_700)
  doc.text(input.businessName, MARGIN, footerY + 13)

  // Right-side meta (page number) — useful for multi-page offers.
  const pageCount = doc.getNumberOfPages()
  if (pageCount > 1) {
    for (let p = 1; p <= pageCount; p++) {
      doc.setPage(p)
      doc.setFontSize(8)
      setTextColor(doc, SLATE_400)
      doc.text(`Seite ${p} / ${pageCount}`, RIGHT_X, PAGE_HEIGHT - 10, {
        align: 'right',
      })
    }
  }
}

// ---------------------------------------------------------------------------
// Filename + counter helpers
// ---------------------------------------------------------------------------

/**
 * Build a safe download filename like
 *   `Angebot_Familie_Schmidt_2026-05-11.pdf`
 * The customer name is stripped of characters that browsers/filesystems
 * dislike, and capped at 50 chars to avoid OS limits.
 */
export function buildAngebotFilename(customerName: string, date: Date): string {
  // Allow ASCII letters/digits, German umlauts (ÄÖÜäöüß), whitespace and
  // hyphens. Everything else is stripped so the filename works on every OS.
  const safeCustomer =
    customerName
      .replace(/[^a-zA-Z0-9ÄÖÜäöüß\s-]/g, '')
      .trim()
      .replace(/\s+/g, '_')
      .slice(0, 50) || 'Kunde'
  const yyyy = date.getFullYear()
  const mm = String(date.getMonth() + 1).padStart(2, '0')
  const dd = String(date.getDate()).padStart(2, '0')
  return `Angebot_${safeCustomer}_${yyyy}-${mm}-${dd}.pdf`
}

/**
 * Generate the next Angebotsnummer like `ANG-2026-001`. Sequence is stored
 * in `localStorage` and scoped per year, so the counter resets every January.
 * Falls back to `001` on the server or when storage is unavailable.
 */
export function getNextAngebotNumber(date: Date = new Date()): string {
  const year = date.getFullYear()
  const key = `textflow:angebot_counter:${year}`

  if (typeof window === 'undefined') {
    return `ANG-${year}-001`
  }

  let next = 1
  try {
    const raw = window.localStorage.getItem(key)
    const current = raw ? parseInt(raw, 10) : 0
    next = (Number.isFinite(current) && current > 0 ? current : 0) + 1
    window.localStorage.setItem(key, String(next))
  } catch {
    // Private mode / storage full → fall through with `next = 1`.
  }

  return `ANG-${year}-${String(next).padStart(3, '0')}`
}

/**
 * Trigger a browser download for the given Blob. Falls back to opening the
 * blob URL in a new tab if `download` isn't supported (very rare in modern
 * browsers, but cheap insurance).
 */
export function downloadBlob(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob)
  const anchor = document.createElement('a')
  anchor.href = url
  anchor.download = filename
  anchor.rel = 'noopener'
  document.body.appendChild(anchor)
  anchor.click()
  document.body.removeChild(anchor)
  // Defer revoke so the browser has time to start the download in slower
  // environments (mobile Safari etc).
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}

// ---------------------------------------------------------------------------
// Internal jsPDF tuple-colour helpers
// ---------------------------------------------------------------------------
//
// `doc.setTextColor`, `setDrawColor` and `setFillColor` accept either three
// numeric args or a single greyscale value. TS picks an overload at random
// when we pass a tuple, which sometimes hits the wrong one. These tiny
// wrappers pin us to the (r, g, b) overload via plain numbers and keep the
// call-sites readable.

function setTextColor(doc: jsPDF, rgb: [number, number, number]): void {
  doc.setTextColor(rgb[0], rgb[1], rgb[2])
}

function setDrawColor(doc: jsPDF, rgb: [number, number, number]): void {
  doc.setDrawColor(rgb[0], rgb[1], rgb[2])
}

function setFillColor(doc: jsPDF, rgb: [number, number, number]): void {
  doc.setFillColor(rgb[0], rgb[1], rgb[2])
}
