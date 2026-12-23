import type { TransparencyRecord } from '../../types/domain';
import { formatCurrency, formatDate } from '../../utils/format';

/** Statement: what was paid, when and how much. */
export function Ledger({ records }: { records: TransparencyRecord[] }) {
  return (
    <ul className="divide-y divide-line">
      {records.map((record) => (
        <li
          key={record.id}
          className="flex items-start justify-between gap-5 py-4 first:pt-0 last:pb-0"
        >
          <div className="min-w-0">
            <h3 className="font-sans font-semibold">{record.title}</h3>
            <p className="text-muted">{record.description}</p>
            <p className="mt-1 text-sm text-muted">{formatDate(record.date)}</p>
          </div>
          <p className="shrink-0 font-display text-lg font-semibold tabular-nums">
            {formatCurrency(record.amountUsed)}
          </p>
        </li>
      ))}
    </ul>
  );
}
