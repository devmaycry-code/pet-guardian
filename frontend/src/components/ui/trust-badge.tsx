import type { TrustLevel } from '../../types/domain';
import { trustLabels } from '../../data/labels';
import { Icon } from './icons';

export function TrustBadge({
  level,
  owner = false,
}: {
  level: TrustLevel;
  owner?: boolean;
}) {
  const verified = [
    'verified',
    'community_verified',
    'veterinary_verified',
  ].includes(level);

  return (
    <span
      className={`chip ${verified ? 'bg-trust-soft text-trust' : level === 'suspended' ? 'bg-danger-soft text-danger' : 'bg-paper text-muted ring-1 ring-line'}`}
    >
      <Icon className="size-4" name={verified ? 'shield' : 'shieldOff'} />
      {owner ? 'Responsável: ' : ''}
      {owner ? trustLabels[level].toLowerCase() : trustLabels[level]}
    </span>
  );
}
