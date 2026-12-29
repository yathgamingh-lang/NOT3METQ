import { ArrowLeft } from 'lucide-react';

interface NotFoundViewProps {
  onGoHome: () => void;
}

export function NotFoundView({ onGoHome }: NotFoundViewProps) {
  return (
    <div className="flex min-h-[70vh] w-full items-center justify-center px-6 py-16">
      <div className="glass-surface max-w-md rounded-2xl p-8 text-center sm:p-10">
        <p className="font-mono text-sm font-medium tracking-[0.2em] text-[#ef4444]">404</p>
        <h1 className="mt-3 font-display text-2xl font-semibold tracking-tight text-[#f5f5f7]">
          Page not found
        </h1>
        <p className="mt-2 text-sm leading-relaxed text-[#a1a1aa]">
          The requested NOT3METQ portal route does not exist or has moved.
        </p>
        <button
          type="button"
          onClick={onGoHome}
          className="btn-gold-glow mt-6 inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl px-6 py-2.5 text-sm font-semibold whitespace-nowrap"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          <span>Return to Portal</span>
        </button>
      </div>
    </div>
  );
}
