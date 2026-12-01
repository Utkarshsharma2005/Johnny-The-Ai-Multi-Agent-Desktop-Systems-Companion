import { useEffect } from 'react';
import { useJunoStore } from '../store/junoStore';

export function useAgentState() {
  const setJunoState = useJunoStore((s) => s.setJunoState);

  useEffect(() => {
    const handler = (e: any) => {
      const state = e.detail?.state || e.detail || e;
      if (['IDLE', 'THINKING', 'WORKING', 'TOOL_CALL', 'SUCCESS', 'ERROR', 'DIZZY'].includes(state)) {
        setJunoState(state);
      }
    };
    window.addEventListener('agent_state_changed', handler as any);
    return () => window.removeEventListener('agent_state_changed', handler as any);
  }, [setJunoState]);
}
