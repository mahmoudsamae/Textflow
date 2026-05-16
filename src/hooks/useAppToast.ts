'use client'

import { useMemo } from 'react'
import { useToast } from '@/hooks/use-toast'

/**
 * useAppToast — canonical toast vocabulary for TextFlow.
 *
 * Every page should call these helpers instead of `toast({...})` so wording
 * and visual treatment stay consistent. The hook returns five generic builders
 * (`success`, `warning`, `error`, `info`, `loading`) plus a comprehensive set
 * of named helpers covering every recurring action across the app.
 *
 * Durations are auto-selected per variant by `use-toast.ts` (3 s / 4 s / 5 s).
 */
export function useAppToast() {
  const { toast } = useToast()

  return useMemo(() => {
    // ---------------------------------------------------------------------
    // Generic builders — use when no canonical message fits.
    // ---------------------------------------------------------------------

    const success = (title: string, description?: string) =>
      toast({ title, description, variant: 'success' })

    const warning = (title: string, description?: string) =>
      toast({ title, description, variant: 'warning' })

    const error = (title: string, description?: string) =>
      toast({ title, description, variant: 'destructive' })

    const info = (title: string, description?: string) =>
      toast({ title, description, variant: 'default' })

    // ---------------------------------------------------------------------
    // Canonical SUCCESS messages
    // ---------------------------------------------------------------------

    const generationSuccess = () => success('✓ Text erfolgreich generiert!')

    const copied = () => success('✓ In Zwischenablage kopiert!')

    const favoriteSaved = () => success('✓ Als Favorit gespeichert')

    const favoriteRemoved = () => success('✓ Aus Favoriten entfernt')

    const profileSaved = (description?: string) =>
      success(
        '✓ Profil gespeichert',
        description ?? 'Ihre Daten werden in allen Generatoren als Standard verwendet.'
      )

    const generationDeleted = () => success('✓ Generierung gelöscht')

    const bulkDeleted = (count: number) =>
      success(`✓ ${count} ${count === 1 ? 'Generierung' : 'Generierungen'} gelöscht`)

    const pdfDownloaded = (description?: string) =>
      success('✓ PDF wurde heruntergeladen', description)

    const changesSaved = () => success('✓ Änderungen gespeichert')

    // ---------------------------------------------------------------------
    // WARNING messages
    // ---------------------------------------------------------------------

    /**
     * Free-plan tier nearing exhaustion. Pass the number of remaining
     * generations *after* the most recent one was consumed.
     *   remaining = 1 → "Noch 1 Generierung übrig…"
     *   remaining = 2 → "Noch 2 Generierungen übrig…"
     */
    const limitWarning = (remaining: number) =>
      warning(
        `⚠️ Noch ${remaining} ${remaining === 1 ? 'Generierung' : 'Generierungen'} übrig`,
        'Upgrade für unbegrenzte Nutzung.'
      )

    // ---------------------------------------------------------------------
    // Canonical ERROR messages
    // ---------------------------------------------------------------------

    const generationError = (description?: string) =>
      error(
        '✗ Fehler beim Generieren',
        description ?? 'Bitte versuchen Sie es erneut.'
      )

    const saveError = (description?: string) =>
      error(
        '✗ Speichern fehlgeschlagen',
        description ?? 'Bitte prüfen Sie Ihre Verbindung.'
      )

    const limitReached = () =>
      error(
        '✗ Limit erreicht',
        'Bitte upgraden Sie Ihren Plan.'
      )

    const deleteError = (description?: string) =>
      error(
        '✗ Löschen fehlgeschlagen',
        description ?? 'Bitte erneut versuchen.'
      )

    const copyError = () =>
      error(
        '✗ Kopieren fehlgeschlagen',
        'Bitte den Text manuell markieren und kopieren.'
      )

    const networkError = () =>
      error(
        '✗ Netzwerkfehler',
        'Bitte prüfen Sie Ihre Verbindung und versuchen Sie es erneut.'
      )

    return {
      // generic builders
      success,
      warning,
      error,
      info,
      // success helpers
      generationSuccess,
      copied,
      favoriteSaved,
      favoriteRemoved,
      profileSaved,
      generationDeleted,
      bulkDeleted,
      pdfDownloaded,
      changesSaved,
      // warning helpers
      limitWarning,
      // error helpers
      generationError,
      saveError,
      limitReached,
      deleteError,
      copyError,
      networkError,
    }
  }, [toast])
}
