export function ProgressBar({
  value,
  total,
  label,
}: {
  value: number;
  total: number;
  label: string;
}) {
  const percent =
    total > 0 ? Math.min(100, Math.round((value / total) * 100)) : 0;

  return (
    <div
      aria-label={label}
      aria-valuemax={100}
      aria-valuemin={0}
      aria-valuenow={percent}
      className="h-2.5 overflow-hidden rounded-full bg-line"
      role="progressbar"
    >
      <div
        className="h-full rounded-full bg-care"
        style={{ width: `${percent}%` }}
      />
    </div>
  );
}
