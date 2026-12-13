import { useEffect, useState } from 'react';
import { kvGet, kvSet } from '../lib/db';

export type Pets = { bird: boolean; big: boolean; small: boolean };
const key = 'pets-visible';
const defaults: Pets = { bird: true, big: true, small: true };

export function usePets(): [Pets, (pet: keyof Pets, value: boolean) => void] {
  const [saved, setSaved] = useState<Pets | null>(null);
  const [changes, setChanges] = useState<Partial<Pets>>({});

  useEffect(() => {
    let active = true;
    kvGet<boolean | Pets>(key).then(value => {
      if (!active) return;
      if (typeof value === 'boolean') {
        const migrated = { bird: value, big: value, small: value };
        setSaved(migrated);
        void kvSet(key, migrated);
      } else {
        setSaved({ ...defaults, ...value });
      }
    });
    return () => { active = false; };
  }, []);

  // Keep taps made during the initial IndexedDB read without overriding other pets.
  useEffect(() => {
    if (saved && Object.keys(changes).length) void kvSet(key, { ...saved, ...changes });
  }, [saved, changes]);

  return [{ ...(saved ?? defaults), ...changes }, (pet, value) =>
    setChanges(previous => ({ ...previous, [pet]: value }))];
}
