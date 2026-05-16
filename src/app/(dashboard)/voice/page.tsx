import type { Metadata } from 'next'
import { Mic } from 'lucide-react'
import { VoiceGenerator } from '@/components/generators/VoiceGenerator'

export const metadata: Metadata = {
  title: 'Sprach-Notiz',
  description:
    'Sprechen Sie einfach drauflos – die KI verwandelt Ihre Notiz in einen sauberen, professionellen Text.',
}

export default function VoicePage() {
  return (
    <div className="space-y-6">
      <header className="flex items-start gap-4">
        <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-purple-500 to-pink-500 shadow-lg shadow-pink-200">
          <Mic className="h-6 w-6 text-white" />
        </div>
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            Sprach-Notiz
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Sprechen oder tippen – die KI macht daraus einen klaren,
            professionellen Text.
          </p>
        </div>
      </header>

      <VoiceGenerator />
    </div>
  )
}
