export default function Spinner({ label }: { label?: string }) {
  return (
    <div className="flex items-center gap-3 text-ink-soft" role="status">
      <span className="h-5 w-5 animate-spin rounded-full border-2 border-ink/20 border-t-coral" />
      {label && <span className="text-sm">{label}</span>}
    </div>
  );
}
