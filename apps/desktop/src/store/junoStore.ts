import { create } from 'zustand';

export type JunoState =
  | 'IDLE'
  | 'THINKING'
  | 'WORKING'
  | 'TOOL_CALL'
  | 'SUCCESS'
  | 'ERROR'
  | 'DIZZY'
  | 'NAP'
  | 'CURIOUS'
  | 'WANDER'
  | 'PEEK';

interface JunoStore {
  junoState: JunoState;
  currentPet: 'juno' | 'spongebob';
  appMode: 'PET_IDLE' | 'WHEEL_OPEN' | 'CONSOLE_OPEN';
  setJunoState: (s: JunoState) => void;
  setPet: (p: 'juno' | 'spongebob') => void;
  setAppMode: (m: 'PET_IDLE' | 'WHEEL_OPEN' | 'CONSOLE_OPEN') => void;
}

export const useJunoStore = create<JunoStore>((set) => ({
  junoState: 'IDLE',
  currentPet: 'juno',
  appMode: 'PET_IDLE',
  setJunoState: (s) => set({ junoState: s }),
  setPet: (p) => set({ currentPet: p }),
  setAppMode: (m) => set({ appMode: m }),
}));
