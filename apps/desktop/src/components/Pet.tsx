import Juno from './Juno';
import { useJunoStore } from '../store/junoStore';
import SkillWheel from './SkillWheel';

export default function Pet() {
  const currentPet = useJunoStore((s) => s.currentPet);
  const appMode = useJunoStore((s) => s.appMode);
  const setAppMode = useJunoStore((s) => s.setAppMode);

  const handlePetClick = () => {
    if (appMode === 'CONSOLE_OPEN') {
      const consoleEl = document.getElementById('chat-console');
      if (consoleEl) {
        consoleEl.style.zIndex = '100';
        consoleEl.focus();
        consoleEl.classList.add('console-flash');
        setTimeout(() => consoleEl.classList.remove('console-flash'), 500);
      }
      return;
    }
    if (appMode === 'WHEEL_OPEN') {
      setAppMode('PET_IDLE');
      return;
    }
    setAppMode('WHEEL_OPEN');
  };

  return (
    <div className="pet-container" style={{ position: 'fixed', bottom: 20, right: 20, zIndex: 80 }}>
      {currentPet === 'juno' ? (
        <div onClick={handlePetClick} style={{ cursor: 'pointer' }}>
          <Juno size={110} />
        </div>
      ) : (
        <div onClick={handlePetClick} style={{ cursor: 'pointer' }}>
          <img src="/pets/spongebob.png" width={110} alt="SpongeBob" />
        </div>
      )}
      {appMode === 'WHEEL_OPEN' && <SkillWheel />}
    </div>
  );
}
