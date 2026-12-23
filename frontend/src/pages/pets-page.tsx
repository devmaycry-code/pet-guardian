import { useCallback, useState } from 'react';
import { EmptyState, LoadingState } from '../components/ui/empty-state';
import { PageHeader } from '../components/layout/page-header';
import { PetCard } from '../components/ui/pet-card';
import { SearchFilterBar } from '../components/ui/search-filter-bar';
import { usePetStore } from '../context/pet-store';
import { useRequest } from '../hooks/use-request';
import { petsService } from '../services/pets-service';
import type { NeedPriority, PetSpecies, PetStatus } from '../types/domain';

export function PetsPage() {
  const [query, setQuery] = useState('');
  const [species, setSpecies] = useState<'all' | PetSpecies>('all');
  const [status, setStatus] = useState<'all' | PetStatus>('all');
  const [urgency, setUrgency] = useState<'all' | NeedPriority>('all');
  const catalog = usePetStore((state) => state.pets);
  const statusOptions = [...new Set(catalog.map((pet) => pet.status))];
  const { loading, data, failed } = useRequest(
    useCallback(
      () => petsService.list({ query, species, status, urgency }),
      [query, species, status, urgency],
    ),
  );
  const pets = data ?? [];

  const hasFilters =
    query !== '' || species !== 'all' || status !== 'all' || urgency !== 'all';
  const clearFilters = () => {
    setQuery('');
    setSpecies('all');
    setStatus('all');
    setUrgency('all');
  };

  return (
    <div className="page">
      <PageHeader
        description="Abra a caderneta para conhecer a história, as necessidades e quem cuida de cada um."
        title="Pets para acompanhar"
      />
      <SearchFilterBar
        query={query}
        species={species}
        status={status}
        statusOptions={statusOptions}
        urgency={urgency}
        onQueryChange={setQuery}
        onSpeciesChange={setSpecies}
        onStatusChange={setStatus}
        onUrgencyChange={setUrgency}
      />

      <div className="mt-5 mb-5 flex min-h-8 flex-wrap items-center justify-between gap-3">
        <p className="text-muted" role="status">
          {data ? `${pets.length} ${pets.length === 1 ? 'pet' : 'pets'}` : ''}
        </p>
        {hasFilters ? (
          <button className="link" onClick={clearFilters} type="button">
            Limpar filtros
          </button>
        ) : null}
      </div>

      {!data && !failed ? (
        <LoadingState label="Carregando pets" />
      ) : failed ? (
        <EmptyState
          description="Verifique sua conexão e tente de novo."
          title="Não foi possível carregar os pets"
        />
      ) : pets.length ? (
        <div
          aria-busy={loading}
          className={`grid gap-5 transition-opacity sm:grid-cols-2 lg:grid-cols-3 ${loading ? 'opacity-50' : ''}`}
        >
          {pets.map((pet) => (
            <PetCard key={pet.id} pet={pet} />
          ))}
        </div>
      ) : (
        <EmptyState
          description="Tente outro nome, cidade ou animal, ou tire algum filtro."
          title="Nenhum pet com esses filtros"
        />
      )}
    </div>
  );
}
