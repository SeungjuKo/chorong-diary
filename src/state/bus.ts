// 초롱이 마스코트에게 보내는 간단한 이벤트 버스
type Listener = (e: MascotEvent) => void;
export type MascotEvent = { type: 'fly' } | { type: 'cheer'; text?: string } | { type: 'say'; text: string };

const listeners = new Set<Listener>();
export const mascotBus = {
  emit(e: MascotEvent) {
    listeners.forEach(l => l(e));
  },
  on(l: Listener) {
    listeners.add(l);
    return () => void listeners.delete(l);
  },
};

// 횃대(Perch) 요소 레지스트리
type PerchListener = () => void;
const perches = new Map<string, HTMLElement>();
const perchListeners = new Set<PerchListener>();
export const perchRegistry = {
  set(id: string, el: HTMLElement | null) {
    if (el) perches.set(id, el);
    else perches.delete(id);
    perchListeners.forEach(l => l());
  },
  get: (id: string) => perches.get(id),
  on(l: PerchListener) {
    perchListeners.add(l);
    return () => void perchListeners.delete(l);
  },
};

export const perchRef = (id: string) => (el: HTMLElement | null) => perchRegistry.set(id, el);
