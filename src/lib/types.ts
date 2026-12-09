export type CareKey = 'wing' | 'vet' | 'weight' | 'trim' | 'molt' | 'bath' | 'poop' | 'treat';

export interface CareItem {
  note: string;
  grams?: number; // weight
  cost?: number; // vet
  hospital?: string; // vet
  nextVisit?: string; // vet (YYYY-MM-DD)
  level?: 1 | 2 | 3; // molt
  status?: 'ok' | 'warn'; // poop
  items?: string[]; // treat
}

export type Mood = '' | 'excited' | 'sweet' | 'sleepy' | 'grumpy' | 'fluffy';

export interface DayRecord {
  date: string;
  care: Partial<Record<CareKey, CareItem>>;
  mood: Mood;
  diary: string;
  updatedAt?: string;
  version?: string;
}

export interface Settings {
  wingCycleDays: number;
  weighCycleDays: number;
}

export interface Photo {
  id: string | number;
  date: string;
  url: string;
  name?: string;
  type?: string;
  size?: number;
  memo: string;
  favorite: boolean;
  metadataUnavailable?: boolean;
}

export type TabKey = 'calendar' | 'gallery' | 'health' | 'settings';
