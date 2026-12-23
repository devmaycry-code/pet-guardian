import type {
  HelpType,
  NeedPriority,
  PetSpecies,
  PetStatus,
} from '../../types/domain';
import {
  helpLabels,
  needPriorityLabels,
  petStatusLabels,
  speciesLabels,
} from '../../data/labels';
import { Icon } from './icons';

type Species = 'all' | PetSpecies;

export type HelpFilter = 'all' | '1' | HelpType;

interface SearchFilterBarProps {
  help: HelpFilter;
  onHelpChange: (value: HelpFilter) => void;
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

export function SearchFilterBar(props: SearchFilterBarProps) {
  return (
    <div
      className="grid grid-cols-2 gap-3 lg:grid-cols-[1fr_auto_auto_auto_auto]"
      role="search"
    >
      <div className="relative col-span-2 lg:col-span-1">
        <Icon
          className="absolute top-3.5 left-3.5 size-5 text-muted"
          name="search"
        />
        <input
          aria-label="Buscar por nome, cidade ou animal"
          className="field pl-11"
          placeholder="Nome, cidade ou animal"
          type="search"
          value={props.query}
          onChange={(event) => props.onQueryChange(event.target.value)}
        />
      </div>
      <select
        aria-label="Animal"
        className="field"
        value={props.species}
        onChange={(event) =>
          props.onSpeciesChange(event.target.value as Species)
        }
      >
        <option value="all">Todos os animais</option>
        {Object.entries(speciesLabels).map(([value, label]) => (
          <option key={value} value={value}>
            {label}
          </option>
        ))}
      </select>
      <select
        aria-label="Pedidos de ajuda"
        className="field"
        value={props.help}
        onChange={(event) =>
          props.onHelpChange(event.target.value as HelpFilter)
        }
      >
        <option value="all">Ajuda</option>
        <option value="1">Qualquer pedido de ajuda</option>
        {Object.entries(helpLabels)
          .filter(([value]) => value !== 'OTHER')
          .map(([value, label]) => (
            <option key={value} value={value}>
              {label}
            </option>
          ))}
      </select>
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
