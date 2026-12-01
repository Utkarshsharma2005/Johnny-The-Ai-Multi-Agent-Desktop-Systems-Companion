import { useJunoStore } from '../store/junoStore';
import './Juno.css';

const faceMap: Record<string, string> = {
  IDLE: '/juno/State=juno_idle.svg',
  WANDER: '/juno/State=juno_wander.svg',
  NAP: '/juno/State=juno_nap.svg',
  PEEK: '/juno/State=juno_peek.svg',
  CURIOUS: '/juno/State=juno_curious.svg',
  THINKING: '/juno/State=juno_thinking.svg',
  WORKING: '/juno/State=juno_working.svg',
  TOOL_CALL: '/juno/State=juno_working.svg',
  SUCCESS: '/juno/State=juno_success.svg',
  ERROR: '/juno/State=juno_error.svg',
  DIZZY: '/juno/State=juno_dizzy.svg',
};

export default function Juno({ size = 120, inWheel = false }: { size?: number; inWheel?: boolean }) {
  const junoState = useJunoStore((s) => s.junoState);
  const src = faceMap[junoState] || faceMap.IDLE;
  const animClass = `juno-anim-${junoState.toLowerCase()}`;

  return (
    <img
      src={src}
      alt="Juno - Johnny companion"
      width={size}
      height={size}
      className={`juno-face ${animClass} ${inWheel ? 'juno-in-wheel' : ''}`}
      draggable={false}
      onError={(e) => {
        (e.target as HTMLImageElement).src = '/juno/State=juno_idle.svg';
      }}
      style={{ background: 'transparent' }}
    />
  );
}
