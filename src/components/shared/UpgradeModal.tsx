'use client'

import { useState } from 'react'
import { Check, Sparkles, ArrowRight, Loader2 } from 'lucide-react'
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { useAppToast } from '@/hooks/useAppToast'
import { PLANS } from '@/lib/stripe'
import { cn } from '@/lib/utils'

type UpgradePlan = 'basic' | 'pro'

export interface UpgradeModalProps {
  isOpen: boolean
  onClose: () => void
}

export function UpgradeModal({ isOpen, onClose }: UpgradeModalProps) {
  const [loadingPlan, setLoadingPlan] = useState<UpgradePlan | null>(null)
  const toastApi = useAppToast()

  const handleUpgrade = async (plan: UpgradePlan) => {
    const priceId = PLANS[plan].priceId
    if (!priceId) {
      toastApi.error(
        'Plan derzeit nicht verfügbar',
        'Bitte später erneut versuchen oder den Support kontaktieren.'
      )
      return
    }

    setLoadingPlan(plan)
    try {
      const res = await fetch('/api/stripe/checkout', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ priceId }),
      })
      const data: { url?: string; error?: string } = await res.json()

      if (!res.ok || !data.url) {
        throw new Error(data.error ?? `HTTP ${res.status}`)
      }

      window.location.href = data.url
    } catch (err) {
      console.error('[UpgradeModal] checkout failed', err)
      toastApi.error(
        'Upgrade fehlgeschlagen',
        'Beim Start des Bezahlvorgangs ist ein Fehler aufgetreten.'
      )
      setLoadingPlan(null)
    }
  }

  return (
    <Dialog
      open={isOpen}
      onOpenChange={(open) => {
        if (!open) onClose()
      }}
    >
      <DialogContent className="max-w-3xl gap-6 p-0 overflow-hidden">
        <div className="bg-gradient-to-br from-blue-50 via-indigo-50 to-white px-6 pt-8 pb-6">
          <DialogHeader className="text-center sm:text-center">
            <DialogTitle className="text-2xl font-bold tracking-tight text-slate-900">
              Limit erreicht 🚀
            </DialogTitle>
            <DialogDescription className="text-base text-slate-600">
              Upgrade für unbegrenzte Generierungen
            </DialogDescription>
          </DialogHeader>
        </div>

        <div className="grid grid-cols-1 gap-4 px-6 pb-6 sm:grid-cols-2">
          <PlanCard
            planKey="basic"
            highlighted
            loading={loadingPlan === 'basic'}
            disabledByOther={loadingPlan !== null && loadingPlan !== 'basic'}
            onUpgrade={() => handleUpgrade('basic')}
          />
          <PlanCard
            planKey="pro"
            loading={loadingPlan === 'pro'}
            disabledByOther={loadingPlan !== null && loadingPlan !== 'pro'}
            onUpgrade={() => handleUpgrade('pro')}
          />
        </div>
      </DialogContent>
    </Dialog>
  )
}

interface PlanCardProps {
  planKey: UpgradePlan
  highlighted?: boolean
  loading: boolean
  disabledByOther: boolean
  onUpgrade: () => void
}

function PlanCard({
  planKey,
  highlighted = false,
  loading,
  disabledByOther,
  onUpgrade,
}: PlanCardProps) {
  const plan = PLANS[planKey]
  const unavailable = !plan.priceId
  const buttonDisabled = unavailable || loading || disabledByOther

  return (
    <div
      className={cn(
        'relative flex flex-col rounded-xl border-2 bg-white p-6 transition-shadow',
        highlighted
          ? 'border-blue-500 shadow-lg ring-1 ring-blue-100'
          : 'border-slate-200 hover:border-slate-300'
      )}
    >
      {highlighted && (
        <Badge className="absolute -top-3 left-1/2 -translate-x-1/2 gap-1 border-transparent bg-blue-600 text-white hover:bg-blue-600">
          <Sparkles className="h-3 w-3" />
          Empfohlen
        </Badge>
      )}

      <div className="space-y-1">
        <h3
          className={cn(
            'text-lg font-bold',
            highlighted ? 'text-blue-700' : 'text-slate-900'
          )}
        >
          {plan.name}
        </h3>
        <div className="flex items-baseline gap-1">
          <span className="text-3xl font-bold text-slate-900 tabular-nums">
            {plan.price}€
          </span>
          <span className="text-sm text-slate-500">/Monat</span>
        </div>
      </div>

      <ul className="mt-5 flex-1 space-y-2.5">
        {plan.features.map((feature) => (
          <li
            key={feature}
            className="flex items-start gap-2 text-sm text-slate-700"
          >
            <Check
              className={cn(
                'mt-0.5 h-4 w-4 shrink-0',
                highlighted ? 'text-blue-600' : 'text-green-600'
              )}
            />
            <span>{feature}</span>
          </li>
        ))}
      </ul>

      <Button
        type="button"
        onClick={onUpgrade}
        disabled={buttonDisabled}
        className={cn(
          'mt-6 w-full gap-2',
          highlighted
            ? 'bg-blue-600 hover:bg-blue-700'
            : 'bg-slate-900 hover:bg-slate-800'
        )}
      >
        {loading ? (
          <>
            <Loader2 className="h-4 w-4 animate-spin" />
            Wird geladen…
          </>
        ) : unavailable ? (
          'Bald verfügbar'
        ) : (
          <>
            Jetzt upgraden
            <ArrowRight className="h-4 w-4" />
          </>
        )}
      </Button>
    </div>
  )
}
