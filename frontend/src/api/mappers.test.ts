import { describe, expect, it } from 'vitest';
import { petAnimal } from '../data/labels';
import { mapRemotePetToPet } from './mappers';

const apiPet = {
  id: 1,
  name: 'Kiko',
  slug: 'kiko',
  species: 'bird',
  gender: 'unknown',
  age: '2 anos',
  size: 'small',
  story: 'História',
  city: 'Joinville',
  state: 'SC',
};

describe('mapRemotePetToPet', () => {
  it('keeps the species and prefers the specific animal name', () => {
    const pet = mapRemotePetToPet({ ...apiPet, species_name: 'Calopsita' });

    expect(pet).toMatchObject({ species: 'bird', sex: 'unknown', wild: false });
    expect(petAnimal(pet)).toBe('Calopsita');
    expect(petAnimal(mapRemotePetToPet(apiPet))).toBe('Ave');
  });

  it('never turns an unknown species into a dog', () => {
    const pet = mapRemotePetToPet({ ...apiPet, species: 'Furão' });

    expect(pet.species).toBe('other');
    expect(petAnimal(pet)).toBe('Furão');
  });
});
