'use client'

import { Briefcase, Smile, Star, type LucideIcon } from 'lucide-react'
import { cn } from '@/lib/utils'
import type { Tone } from '@/types'

interface ToneOption {
  value: Tone
  label: string
  description: string
  icon: LucideIcon
}

const TONE_OPTIONS: ToneOption[] = [
  {
    value: 'formal',
    label: 'Formell',
    description: 'Sehr geehrte/r …',
    icon: Briefcase,
  },
  {
    value: 'friendly',
    label: 'Freundlich',
    description: 'Locker und herzlich',
    icon: Smile,
  },
  {
    value: 'professional',
    label: 'Professionell',
    description: 'Klar und sachlich',
    icon: Star,
  },
]

export interface ToneSelectorProps {
  value: Tone
  onChange: (tone: Tone) => void
  /** Optional id used for label association. */
  id?: string
  /** Disables all options. */
  disabled?: boolean
}

export function ToneSelector({
  value,
  onChange,
  id,
  disabled = false,
}: ToneSelectorProps) {
  return (
    <div
      id={id}
      role="radiogroup"
      aria-label="Ton der Generierung"
      className="grid grid-cols-3 gap-3"
    >
      {TONE_OPTIONS.map(({ value: optionValue, label, description, icon: Icon }) => {
        const selected = optionValue === value
        return (
          <button
            key={optionValue}
            type="button"
            role="radio"
            aria-checked={selected}
            disabled={disabled}
            onClick={() => onChange(optionValue)}
            className={cn(
              'group flex flex-col items-center gap-2 rounded-xl border-2 bg-white p-4 text-center transition-all',
              'focus:outline-none focus:ring-2 focus:ring-blue-200',
              selected
                ? 'border-blue-500 bg-blue-50 shadow-sm'
                : 'border-slate-200 hover:border-slate-300 hover:bg-slate-50',
              disabled && 'cursor-not-allowed opacity-50'
            )}
          >
            <div
              className={cn(
                'flex h-10 w-10 items-center justify-center rounded-full transition-colors',
                selected
                  ? 'bg-blue-500 text-white'
                  : 'bg-slate-100 text-slate-500 group-hover:bg-slate-200'
              )}
            >
              <Icon className="h-5 w-5" />
            </div>
            <div>
              <div
                className={cn(
                  'text-sm font-semibold',
                  selected ? 'text-blue-700' : 'text-slate-900'
                )}
              >
                {label}
              </div>
              <div className="mt-0.5 text-xs text-slate-500">{description}</div>
            </div>
          </button>
        )
      })}
    </div>
  )
}
