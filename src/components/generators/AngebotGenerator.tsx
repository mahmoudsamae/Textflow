'use client'

import { useState } from 'react'
import { FileText, Loader2, Download } from 'lucide-react'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { Label } from '@/components/ui/label'
import { Button } from '@/components/ui/button'
import { useAppToast } from '@/hooks/useAppToast'
import { useScrollToResult } from '@/hooks/useScrollToResult'
import { GenerationResult } from '@/components/shared/GenerationResult'
import { UpgradeModal } from '@/components/shared/UpgradeModal'
import {
  ProfileBadge,
  ProfileEditLink,
} from '@/components/shared/ProfileBadge'
import {
  buildAngebotFilename,
  downloadBlob,
  generateAngebotPdf,
  getNextAngebotNumber,
  type AngebotPdfProfile,
} from '@/lib/angebot-pdf'
import type { AngebotData, GenerateResponse } from '@/types'

export interface AngebotGeneratorProps {
  /**
   * Pre-fill values from the user's Settings → Geschäftsprofil. Also used to
   * stamp contact info onto the generated PDF.
   */
  profile: {
    business_name: string | null
    owner_name: string | null
    city: string | null
    phone: string | null
    website: string | null
    email: string | null
  }
}

export function AngebotGenerator({ profile }: AngebotGeneratorProps) {
  const toastApi = useAppToast()

  const [businessName, setBusinessName] = useState(profile.business_name ?? '')
  const [ownerName, setOwnerName] = useState(profile.owner_name ?? '')
  const [customerName, setCustomerName] = useState('')
  const [services, setServices] = useState('')
  const [totalPrice, setTotalPrice] = useState('')
  const [notes, setNotes] = useState('')

  const [isLoading, setIsLoading] = useState(false)
  const [isExportingPdf, setIsExportingPdf] = useState(false)
  const [output, setOutput] = useState('')
  const [showUpgrade, setShowUpgrade] = useState(false)

  // Scroll to the result section after a successful generation (matters on
  // mobile where the result sits below the form).
  const resultRef = useScrollToResult<HTMLDivElement>(output)

  // "Aus Profil" badge visibility — disappears as soon as the user edits the
  // field, so the badge always reflects the *current* state.
  const businessNameFromProfile =
    !!profile.business_name && businessName === profile.business_name
  const ownerNameFromProfile =
    !!profile.owner_name && ownerName === profile.owner_name

  const performGeneration = async () => {
    if (isLoading) return

    if (
      !businessName.trim() ||
      !ownerName.trim() ||
      !customerName.trim() ||
      !services.trim() ||
      !totalPrice
    ) {
      toastApi.error(
        'Bitte alle Pflichtfelder ausfüllen',
        'Geschäftsname, Inhaber, Kunde, Leistungen und Gesamtpreis sind erforderlich.'
      )
      return
    }

    const priceNumber = Number(totalPrice)
    if (!Number.isFinite(priceNumber) || priceNumber <= 0) {
      toastApi.error('Ungültiger Preis', 'Bitte einen positiven Betrag eingeben.')
      return
    }

    setIsLoading(true)
    setOutput('')

    try {
      const data: AngebotData = {
        business_name: businessName.trim(),
        owner_name: ownerName.trim(),
        customer_name: customerName.trim(),
        services: services.trim(),
        total_price: priceNumber,
        notes: notes.trim() || undefined,
      }

      const res = await fetch('/api/generate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ type: 'angebot', data }),
      })
      const json = (await res.json()) as GenerateResponse

      if (!res.ok || !json.success) {
        if (json.error === 'LIMIT_REACHED') {
          toastApi.limitReached()
          setShowUpgrade(true)
          return
        }
        toastApi.generationError(json.error)
        return
      }

      setOutput(json.output ?? '')
      toastApi.generationSuccess()
      if (json.generations_remaining === 1) {
        toastApi.limitWarning(1)
      }
    } catch (err) {
      console.error('[AngebotGenerator] generation failed', err)
      toastApi.generationError('Netzwerkfehler – bitte erneut versuchen.')
    } finally {
      setIsLoading(false)
    }
  }

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    performGeneration()
  }

  const handleSaveFavorite = () => {
    toastApi.info(
      'Favorit-Funktion in Vorbereitung',
      'Diese Funktion wird in Kürze verfügbar sein.'
    )
  }

  const handleDownloadPdf = async () => {
    if (isExportingPdf) return

    // Same validation as the API generator — the PDF needs all the data to
    // produce a usable document.
    if (
      !businessName.trim() ||
      !ownerName.trim() ||
      !customerName.trim() ||
      !services.trim() ||
      !totalPrice
    ) {
      toastApi.error(
        'Angaben fehlen',
        'Bitte Geschäftsname, Inhaber, Kunde, Leistungen und Preis ausfüllen.'
      )
      return
    }

    const priceNumber = Number(totalPrice)
    if (!Number.isFinite(priceNumber) || priceNumber <= 0) {
      toastApi.error('Ungültiger Preis', 'Bitte einen positiven Betrag eingeben.')
      return
    }

    setIsExportingPdf(true)
    try {
      const pdfProfile: AngebotPdfProfile = {
        city: profile.city,
        phone: profile.phone,
        website: profile.website,
        email: profile.email,
      }

      const date = new Date()
      const angebotNumber = getNextAngebotNumber(date)

      const blob = generateAngebotPdf({
        businessName: businessName.trim(),
        ownerName: ownerName.trim(),
        customerName: customerName.trim(),
        services: services.trim(),
        totalPriceGross: priceNumber,
        notes: notes.trim() || undefined,
        profile: pdfProfile,
        angebotNumber,
        date,
      })

      downloadBlob(blob, buildAngebotFilename(customerName.trim(), date))

      toastApi.pdfDownloaded(`Angebots-Nr.: ${angebotNumber}`)
    } catch (err) {
      console.error('[AngebotGenerator] PDF export failed', err)
      toastApi.error(
        '✗ PDF-Erstellung fehlgeschlagen',
        'Bitte erneut versuchen.'
      )
    } finally {
      setIsExportingPdf(false)
    }
  }

  return (
    <>
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {/* Form */}
        <form
          onSubmit={handleSubmit}
          className="space-y-5 rounded-xl border border-slate-200 bg-white p-4 shadow-sm sm:p-6"
        >
          <ProfileEditLink className="ml-auto flex w-fit" />

          <div className="space-y-2">
            <div className="flex items-center gap-2">
              <Label htmlFor="business_name">Geschäftsname</Label>
              {businessNameFromProfile && <ProfileBadge />}
            </div>
            <Input
              id="business_name"
              required
              value={businessName}
              onChange={(e) => setBusinessName(e.target.value)}
              placeholder="z.B. Müller Sanitär GmbH"
              autoComplete="organization"
            />
          </div>

          <div className="space-y-2">
            <div className="flex items-center gap-2">
              <Label htmlFor="owner_name">Inhabername</Label>
              {ownerNameFromProfile && <ProfileBadge />}
            </div>
            <Input
              id="owner_name"
              required
              value={ownerName}
              onChange={(e) => setOwnerName(e.target.value)}
              placeholder="z.B. Anna Müller"
              autoComplete="name"
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="customer_name">Kundenname</Label>
            <Input
              id="customer_name"
              required
              value={customerName}
              onChange={(e) => setCustomerName(e.target.value)}
              placeholder="z.B. Familie Schmidt"
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="services">Leistungen</Label>
            <Textarea
              id="services"
              required
              value={services}
              onChange={(e) => setServices(e.target.value)}
              placeholder={'Eine Leistung pro Zeile, z.B.:\nBadezimmer-Sanierung 8 m²\nNeue Fliesen verlegen\nDuschwand einbauen'}
              rows={5}
              className="resize-none"
            />
            <p className="text-xs text-slate-500">
              Tipp: Eine Leistung pro Zeile für eine saubere Auflistung.
            </p>
          </div>

          <div className="space-y-2">
            <Label htmlFor="total_price">Gesamtpreis</Label>
            <div className="relative">
              <Input
                id="total_price"
                required
                type="number"
                inputMode="decimal"
                min={0}
                step="0.01"
                value={totalPrice}
                onChange={(e) => setTotalPrice(e.target.value)}
                placeholder="0,00"
                className="pr-10"
              />
              <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-sm font-medium text-slate-500">
                €
              </span>
            </div>
            <p className="text-xs text-slate-500">
              Brutto-Endbetrag inkl. 19 % MwSt.
            </p>
          </div>

          <div className="space-y-2">
            <Label htmlFor="notes">
              Besondere Hinweise{' '}
              <span className="text-xs font-normal text-slate-400">
                (optional)
              </span>
            </Label>
            <Textarea
              id="notes"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="z.B. Zusätzliche Vereinbarungen, Termine, Besonderheiten…"
              rows={3}
              className="resize-none"
            />
          </div>

          <Button
            type="submit"
            size="lg"
            disabled={isLoading}
            className="w-full gap-2 bg-blue-600 hover:bg-blue-700"
          >
            {isLoading ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                Wird generiert...
              </>
            ) : (
              <>
                <FileText className="h-4 w-4" />
                Angebot erstellen
              </>
            )}
          </Button>
        </form>

        {/* Result */}
        <div
          ref={resultRef}
          className="scroll-mt-20 space-y-3 lg:sticky lg:top-8 lg:self-start"
        >
          <GenerationResult
            output={output}
            type="angebot"
            isLoading={isLoading}
            onRegenerate={performGeneration}
            onSaveFavorite={handleSaveFavorite}
          />

          <Button
            type="button"
            variant="outline"
            disabled={isLoading || isExportingPdf}
            onClick={handleDownloadPdf}
            className="w-full gap-2"
          >
            {isExportingPdf ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                PDF wird erstellt…
              </>
            ) : (
              <>
                <Download className="h-4 w-4" />
                Als PDF speichern
              </>
            )}
          </Button>
        </div>
      </div>

      <UpgradeModal
        isOpen={showUpgrade}
        onClose={() => setShowUpgrade(false)}
      />
    </>
  )
}
