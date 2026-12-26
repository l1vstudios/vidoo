export function VidooEyes({ compact = false }: { compact?: boolean }) {
  const eyeSize = compact ? 'size-3' : 'size-5 sm:size-6 md:size-7 shadow-xs';
  const pupilSize = compact ? 'size-1 translate-x-px -translate-y-px' : 'size-2 sm:size-2.5 md:size-3 translate-x-0.5 -translate-y-0.5';

  return (
    <span aria-hidden="true" className={compact ? 'inline-flex h-7 shrink-0 items-center gap-0.5' : 'pointer-events-none absolute right-[0.42em] bottom-[0.25em] flex items-center gap-1.5 sm:gap-2'}>
      {['left', 'right'].map(eye => (
        <span key={eye} className={`${eyeSize} flex items-center justify-center overflow-hidden rounded-full border-2 border-[#171717] bg-white`}>
          <span className={`${pupilSize} rounded-full bg-[#171717]`} />
        </span>
      ))}
    </span>
  );
}
