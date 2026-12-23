import type { NeedPriority, PetStatus } from '../../types/domain';
import { needPriorityLabels, petStatusLabels } from '../../data/labels';
import { Icon } from './icons';

type Species = 'all' | 'dog' | 'cat';

interface SearchFilterBarProps {
  query: string;
  species: Species;
  status: 'all' | PetStatus;
  urgency: 'all' | NeedPriority;
  statusOptions: PetStatus[];
  onQueryChange: (value: string) => void;
  onSpeciesChange: (value: Species) => void;
  onStatusChange: (value: 'all' | PetStatus) => void;
  onUrgencyChange: (value: 'all' | NeedPriority) => void;
}

const speciesOptions: [Species, string][] = [
  ['all', 'Todos'],
  ['dog', 'Cães'],
  ['cat', 'Gatos'],
];

export function SearchFilterBar(props: SearchFilterBarProps) {
  return (
    <div
      className="grid grid-cols-2 gap-3 lg:grid-cols-[1fr_auto_auto_auto]"
      role="search"
    >
      <div className="relative col-span-2 lg:col-span-1">
        <Icon
          className="absolute top-3.5 left-3.5 size-5 text-muted"
          name="search"
        />
        <input
          aria-label="Buscar por nome ou cidade"
          className="field pl-11"
          placeholder="Nome ou cidade"
          type="search"
          value={props.query}
          onChange={(event) => props.onQueryChange(event.target.value)}
        />
      </div>
      <div
        aria-label="Espécie"
        className="flex rounded-xl border border-[#8fa497] bg-card p-1 col-span-2 lg:col-span-1"
        role="group"
      >
        {speciesOptions.map(([value, label]) => (
          <button
            key={value}
            aria-pressed={props.species === value}
            className={`min-h-10 flex-1 rounded-lg px-4 font-semibold transition-colors ${
              props.species === value
                ? 'bg-care text-white'
                : 'hover:bg-care-soft'
            }`}
            onClick={() => props.onSpeciesChange(value)}
            type="button"
          >
            {label}
          </button>
        ))}
      </div>
      <select
        aria-label="Situação"
        className="field"
        value={props.status}
        onChange={(event) =>
          props.onStatusChange(event.target.value as 'all' | PetStatus)
        }
      >
        <option value="all">Situação</option>
        {props.statusOptions.map((value) => (
          <option key={value} value={value}>
            {petStatusLabels[value]}
          </option>
        ))}
      </select>
      <select
        aria-label="Urgência"
        className="field"
        value={props.urgency}
        onChange={(event) =>
          props.onUrgencyChange(event.target.value as 'all' | NeedPriority)
        }
      >
        <option value="all">Urgência</option>
        {(['critical', 'high', 'medium', 'low'] as const).map((value) => (
          <option key={value} value={value}>
            Urgência {needPriorityLabels[value].toLowerCase()}
          </option>
        ))}
      </select>
    </div>
  );
}
