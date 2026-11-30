interface VoiceWaveformProps {
  active: boolean;
  mode?: 'listening' | 'speaking' | 'idle';
  compact?: boolean;
}

const BAR_HEIGHTS = [28, 48, 76, 56, 94, 68, 86, 44, 72, 92, 60, 40, 78, 52, 32];

export function VoiceWaveform({ active, mode = 'idle', compact = false }: VoiceWaveformProps) {
  const colorClass =
    mode === 'listening'
      ? 'bg-violet-600 dark:bg-violet-400'
      : mode === 'speaking'
      ? 'bg-teal-600 dark:bg-teal-400'
      : 'bg-sky-500/50 dark:bg-sky-400/40';

  return (
    <div
      className={`flex items-center justify-center gap-1 ${compact ? 'h-6' : 'h-12'}`}
      aria-hidden="true"
    >
      {BAR_HEIGHTS.map((h, idx) => (
        <span
          key={idx}
          className={`w-1 rounded-full transition-transform duration-200 ${colorClass}`}
          style={{
            height: `${active ? h : 22}%`,
            transform: active ? `scaleY(${0.65 + ((idx % 4) * 0.14)})` : 'scaleY(0.55)',
            animation: active ? `pulse ${0.7 + (idx % 5) * 0.12}s ease-in-out infinite alternate` : 'none',
          }}
        />
      ))}
    </div>
  );
}
