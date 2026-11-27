/**
 * SkillWheel.tsx — Phase 8 Juno 280px Radial Action Wheel.
 *
 * Architecture:
 *  - 280px diameter circular wheel (#17171A, 1px solid #26262A, no blue gradients).
 *  - Center: Juno emotion SVG (112x112) reflecting live agentState with CSS animations.
 *  - Inner Ring: 4 primary 64px circular buttons (Chat, Code, Agents, Console).
 *  - Outer Ring: Contextual sub-actions revealed on hover/focus of an inner button.
 *  - Full keyboard support: Arrow keys to navigate, Enter to select, Esc to close.
 */

import React, { useState, useEffect, useRef } from 'react';
import {
  MessageSquare,
  Eye,
  Globe,
  Wrench,
  Database,
  Terminal,
  Users,
  Settings,
  OctagonAlert,
  X,
  Sparkles,
  ArrowLeft,
  CheckCircle2,
  ClipboardCheck,
  Activity,
} from 'lucide-react';
import type { AgentState } from '../engine/Director';
import type { PetPosition } from '../engine/PetEngine';
import { playWheelSound } from '../engine/wheelSounds';

export type WheelAction =
  | 'chat'
  | 'vision'
  | 'browser'
  | 'tools'
  | 'memory'
  | 'tasks'
  | 'orchestration'
  | 'settings'
  | 'requirements'
  | 'verify'
  | 'telemetry';

interface SkillWheelProps {
  character: string;
  onSelectCharacter?: (char: string) => void;
  onAction: (action: WheelAction) => void;
  onClose: () => void;
  agentState: AgentState;
  notificationMode?: 'green' | 'yellow' | 'red';
  onTerminateTasks?: () => Promise<boolean>;
  onPetPosition: (callback: (position: PetPosition) => void) => () => void;
}

interface SubActionDef {
  id: WheelAction | 'characters';
  label: string;
  icon: React.ReactNode;
}

interface InnerButtonDef {
  id: 'chat' | 'code' | 'agents' | 'console';
  label: string;
  primaryAction: WheelAction;
  angle: number; // degrees clockwise from top (0 = top, 90 = right, 180 = bottom, 270 = left)
  icon: React.ReactNode;
  tooltip: string;
  subActions: SubActionDef[];
}

const INNER_BUTTONS: InnerButtonDef[] = [
  {
    id: 'chat',
    label: 'Chat',
    primaryAction: 'chat',
    angle: 0,
    icon: <MessageSquare size={18} />,
    tooltip: 'Open Chat Console',
    subActions: [
      { id: 'vision', label: 'Vision', icon: <Eye size={12} /> },
      { id: 'browser', label: 'Browser', icon: <Globe size={12} /> },
    ],
  },
  {
    id: 'code',
    label: 'Code',
    primaryAction: 'tasks',
    angle: 90,
    icon: <Terminal size={18} />,
    tooltip: 'Autonomous DAG & Code Review',
    subActions: [
      { id: 'tasks', label: 'New Task', icon: <Terminal size={12} /> },
      { id: 'verify', label: 'Verify', icon: <CheckCircle2 size={12} /> },
      { id: 'requirements', label: 'Specs', icon: <ClipboardCheck size={12} /> },
    ],
  },
  {
    id: 'agents',
    label: 'Agents',
    primaryAction: 'orchestration',
    angle: 180,
    icon: <Users size={18} />,
    tooltip: 'Multi-Agent Council',
    subActions: [
      { id: 'orchestration', label: 'View Fleet', icon: <Users size={12} /> },
      { id: 'memory', label: 'Memory', icon: <Database size={12} /> },
    ],
  },
  {
    id: 'console',
    label: 'Console',
    primaryAction: 'settings',
    angle: 270,
    icon: <Settings size={18} />,
    tooltip: 'System, Tools & Telemetry',
    subActions: [
      { id: 'tools', label: 'Tools', icon: <Wrench size={12} /> },
      { id: 'telemetry', label: 'Telemetry', icon: <Activity size={12} /> },
      { id: 'settings', label: 'System', icon: <Settings size={12} /> },
      { id: 'characters', label: 'Persona', icon: <Sparkles size={12} /> },
    ],
  },
];

const CHARACTERS = [
  { id: 'albedo', name: 'Albedo' },
  { id: 'deadpool', name: 'Deadpool' },
  { id: 'klee', name: 'Klee' },
  { id: 'spongebob', name: 'SpongeBob' },
];

const WHEEL_DIAMETER = 280;
const WHEEL_RADIUS = WHEEL_DIAMETER / 2; // 140px
const INNER_RING_RADIUS = 96; // Distance from center to each 64px button center

const FACE_MAP: Record<AgentState, string> = {
  IDLE: 'idle',
  THINKING: 'thinking',
  WORKING: 'working',
  COMPLETED: 'success',
  ERROR: 'error',
};

const ANIMATION_MAP: Record<AgentState, string> = {
  IDLE: 'j-juno-float 3s ease-in-out infinite',
  THINKING: 'j-juno-bob 0.8s ease-in-out infinite',
  WORKING: 'j-juno-wiggle 0.4s ease-in-out infinite',
  COMPLETED: 'j-juno-jump 0.6s ease-in-out 2',
  ERROR: 'j-juno-droop 0.4s ease forwards',
};

function polarToXY(radius: number, angleDeg: number) {
  const rad = ((angleDeg - 90) * Math.PI) / 180;
  return {
    x: radius * Math.cos(rad),
    y: radius * Math.sin(rad),
  };
}

export const SkillWheel: React.FC<SkillWheelProps> = ({
  character = 'albedo',
  onSelectCharacter,
  onAction,
  onClose,
  agentState,
  notificationMode = 'green',
  onTerminateTasks,
  onPetPosition,
}) => {
  const [activeIdx, setActiveIdx] = useState<number>(0);
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);
  const [showCharacters, setShowCharacters] = useState(false);
  const [terminating, setTerminating] = useState(false);
  const [wheelScale, setWheelScale] = useState(1);
  const [imgSrc, setImgSrc] = useState(`/juno/State=juno_${FACE_MAP[agentState] || 'idle'}.svg`);

  const ref = useRef<HTMLDivElement>(null);
  const lastPosition = useRef<PetPosition>({ x: 0, y: 0, size: 96 });

  useEffect(() => {
    const face = FACE_MAP[agentState] || 'idle';
    setImgSrc(`/juno/State=juno_${face}.svg`);
  }, [agentState]);

  // Keyboard navigation (Arrow keys, Enter, Esc) + click outside to close
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
        return;
      }
      if (showCharacters) return;
      if (e.key === 'ArrowRight' || e.key === 'ArrowDown') {
        e.preventDefault();
        playWheelSound('hover');
        setActiveIdx((prev) => {
          const next = (prev + 1) % INNER_BUTTONS.length;
          setHoveredIdx(next);
          return next;
        });
      } else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') {
        e.preventDefault();
        playWheelSound('hover');
        setActiveIdx((prev) => {
          const next = (prev - 1 + INNER_BUTTONS.length) % INNER_BUTTONS.length;
          setHoveredIdx(next);
          return next;
        });
      } else if (e.key === 'Enter') {
        e.preventDefault();
        playWheelSound('select');
        onAction(INNER_BUTTONS[activeIdx].primaryAction);
      }
    };

    const clickOutside = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) {
        onClose();
      }
    };

    window.addEventListener('keydown', onKeyDown);
    const timer = setTimeout(() => {
      window.addEventListener('mousedown', clickOutside);
    }, 60);

    return () => {
      clearTimeout(timer);
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('mousedown', clickOutside);
    };
  }, [activeIdx, onAction, onClose, showCharacters]);

  // Clamp wheel to viewport around PetEngine's live position
  useEffect(() => {
    const placeWheel = (position: PetPosition, scale: number) => {
      const element = ref.current;
      if (!element) return;
      const radius = (WHEEL_RADIUS + 48) * scale;
      const centerX = position.x + position.size / 2;
      const centerY = position.y + position.size / 2;
      const clampCenter = (value: number, extent: number, max: number) =>
        max <= extent * 2 ? max / 2 : Math.max(extent, Math.min(max - extent, value));
      const offsetX = clampCenter(centerX, radius + 8, window.innerWidth) - centerX;
      const offsetY = clampCenter(centerY, radius + 8, window.innerHeight) - centerY;
      element.style.left = `calc(50% + ${offsetX}px)`;
      element.style.top = `calc(50% + ${offsetY}px)`;
    };

    const updatePosition = (position = lastPosition.current) => {
      lastPosition.current = position;
      placeWheel(position, wheelScale);
    };

    const updateScale = () => {
      const maxExtent = (WHEEL_RADIUS + 48) * 2;
      const scale = Math.max(0.5, Math.min(1, (Math.min(window.innerWidth, window.innerHeight) - 16) / maxExtent));
      setWheelScale(scale);
      placeWheel(lastPosition.current, scale);
    };

    const unsubscribe = onPetPosition(updatePosition);
    updateScale();
    window.addEventListener('resize', updateScale);
    return () => {
      unsubscribe();
      window.removeEventListener('resize', updateScale);
    };
  }, [onPetPosition, wheelScale]);

  const handleTerminate = async (e: React.MouseEvent) => {
    e.stopPropagation();
    if (terminating) return;
    setTerminating(true);
    try {
      await onTerminateTasks?.();
    } finally {
      setTimeout(() => setTerminating(false), 800);
    }
  };

  const focusedButton = hoveredIdx !== null ? INNER_BUTTONS[hoveredIdx] : null;
  const statusDotColor =
    notificationMode === 'red' ? '#EF4444' : notificationMode === 'yellow' ? '#F59E0B' : '#22C55E';

  return (
    <div
      ref={ref}
      onPointerDown={(e) => e.stopPropagation()}
      onClick={(e) => e.stopPropagation()}
      style={{
        position: 'absolute',
        width: 0,
        height: 0,
        zIndex: 120,
        pointerEvents: 'auto',
        userSelect: 'none',
        transform: `scale(${wheelScale})`,
        transformOrigin: 'center center',
      }}
      role="menu"
      aria-label="Juno Action Wheel"
    >
      {/* ── 280px Circular Wheel Surface ───────────────────────────── */}
      <div
        style={{
          position: 'absolute',
          left: -WHEEL_RADIUS,
          top: -WHEEL_RADIUS,
          width: WHEEL_DIAMETER,
          height: WHEEL_DIAMETER,
          borderRadius: '50%',
          background: '#17171A',
          border: '1px solid #26262A',
          boxShadow: '0 20px 48px rgba(0, 0, 0, 0.75)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        {/* Subtle inner guide ring */}
        <div
          style={{
            position: 'absolute',
            width: 124,
            height: 124,
            borderRadius: '50%',
            border: '1px solid #26262A',
            pointerEvents: 'none',
          }}
        />

        {/* ── Center: Juno Emotion Face or Character Switcher ───────── */}
        {!showCharacters ? (
          <div
            onClick={() => {
              playWheelSound('select');
              onAction('chat');
            }}
            title="Click to open Console"
            style={{
              width: 112,
              height: 112,
              borderRadius: '50%',
              background: 'transparent',
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              justifyContent: 'center',
              cursor: 'pointer',
              position: 'relative',
              zIndex: 4,
            }}
          >
            <img
              src={imgSrc}
              alt={`Juno (${agentState})`}
              onError={() => setImgSrc('/juno/State=juno_idle.svg')}
              style={{
                width: 96,
                height: 96,
                objectFit: 'contain',
                background: 'transparent',
                animation: ANIMATION_MAP[agentState] || ANIMATION_MAP.IDLE,
                pointerEvents: 'none',
              }}
            />

            {/* Status indicator + Close/Stop controls */}
            <div
              style={{
                position: 'absolute',
                bottom: 2,
                display: 'flex',
                alignItems: 'center',
                gap: 6,
                background: '#111113',
                border: '1px solid #26262A',
                borderRadius: 999,
                padding: '2px 7px',
              }}
              onClick={(e) => e.stopPropagation()}
            >
              <span
                style={{
                  width: 6,
                  height: 6,
                  borderRadius: '50%',
                  background: statusDotColor,
                }}
                title={`State: ${agentState}`}
              />
              <span style={{ fontSize: 9, fontWeight: 600, color: '#A1A1AA', letterSpacing: 0.3 }}>
                {agentState}
              </span>
              {notificationMode !== 'green' && onTerminateTasks && (
                <button
                  type="button"
                  onClick={handleTerminate}
                  disabled={terminating}
                  title="Stop active tasks"
                  style={{
                    background: 'transparent',
                    border: 'none',
                    color: '#EF4444',
                    padding: 0,
                    display: 'flex',
                    cursor: terminating ? 'not-allowed' : 'pointer',
                  }}
                >
                  <OctagonAlert size={10} />
                </button>
              )}
              <button
                type="button"
                onClick={onClose}
                title="Close Wheel (Esc)"
                style={{
                  background: 'transparent',
                  border: 'none',
                  color: '#71717A',
                  padding: 0,
                  display: 'flex',
                  cursor: 'pointer',
                }}
              >
                <X size={10} />
              </button>
            </div>
          </div>
        ) : (
          <div
            style={{
              width: 120,
              height: 120,
              borderRadius: '50%',
              background: '#111113',
              border: '1px solid #26262A',
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              justifyContent: 'center',
              padding: 10,
              gap: 6,
              zIndex: 5,
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: 4, fontSize: 10, fontWeight: 600, color: '#F4F4F5' }}>
              <button
                type="button"
                onClick={() => setShowCharacters(false)}
                style={{ background: 'none', border: 'none', color: '#A1A1AA', cursor: 'pointer', padding: 0, display: 'flex' }}
              >
                <ArrowLeft size={11} />
              </button>
              <span>Persona</span>
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: 4, width: '100%' }}>
              {CHARACTERS.map((c) => {
                const isActive = character === c.id;
                return (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => {
                      onSelectCharacter?.(c.id);
                      setShowCharacters(false);
                    }}
                    style={{
                      fontSize: 9,
                      fontWeight: 600,
                      padding: '4px 2px',
                      borderRadius: 6,
                      background: isActive ? '#F4F4F5' : '#1E1E22',
                      color: isActive ? '#0A0A0B' : '#D4D4D8',
                      border: '1px solid #2A2A2E',
                      cursor: 'pointer',
                    }}
                  >
                    {c.name}
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* ── Inner Ring: 4 Circular 64px Buttons ──────────────────── */}
        {INNER_BUTTONS.map((btn, idx) => {
          const pos = polarToXY(INNER_RING_RADIUS, btn.angle);
          const isFocused = hoveredIdx === idx || (hoveredIdx === null && activeIdx === idx);

          return (
            <button
              key={btn.id}
              type="button"
              role="menuitem"
              title={btn.tooltip}
              onMouseEnter={() => {
                setHoveredIdx(idx);
                setActiveIdx(idx);
                playWheelSound('hover');
              }}
              onClick={() => {
                playWheelSound('select');
                onAction(btn.primaryAction);
              }}
              style={{
                position: 'absolute',
                left: WHEEL_RADIUS + pos.x - 32,
                top: WHEEL_RADIUS + pos.y - 32,
                width: 64,
                height: 64,
                borderRadius: '50%',
                background: isFocused ? '#27272A' : '#1E1E22',
                border: `1px solid ${isFocused ? '#F4F4F5' : '#2E2E34'}`,
                color: isFocused ? '#FFFFFF' : '#D4D4D8',
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                justifyContent: 'center',
                gap: 3,
                cursor: 'pointer',
                transition: 'transform 140ms ease, background 140ms ease, border-color 140ms ease',
                transform: isFocused ? 'scale(1.06)' : 'scale(1)',
                zIndex: 3,
              }}
            >
              {btn.icon}
              <span style={{ fontSize: 10, fontWeight: 600, letterSpacing: 0.2 }}>{btn.label}</span>
            </button>
          );
        })}

        {/* ── Outer Ring: Sub-Actions on Hover ─────────────────────── */}
        {focusedButton && !showCharacters && (
          <div
            onMouseLeave={() => setHoveredIdx(null)}
            style={{
              position: 'absolute',
              inset: 0,
              pointerEvents: 'none',
            }}
          >
            {focusedButton.subActions.map((sub, sIdx) => {
              const total = focusedButton.subActions.length;
              const spread = 28;
              const offsetAngle = (sIdx - (total - 1) / 2) * spread;
              const subPos = polarToXY(WHEEL_RADIUS + 26, focusedButton.angle + offsetAngle);

              return (
                <button
                  key={sub.id}
                  type="button"
                  onClick={() => {
                    playWheelSound('select');
                    if (sub.id === 'characters') {
                      setShowCharacters(true);
                    } else {
                      onAction(sub.id);
                    }
                  }}
                  style={{
                    position: 'absolute',
                    left: WHEEL_RADIUS + subPos.x,
                    top: WHEEL_RADIUS + subPos.y,
                    transform: 'translate(-50%, -50%)',
                    pointerEvents: 'auto',
                    background: '#17171A',
                    border: '1px solid #3F3F46',
                    borderRadius: 999,
                    padding: '4px 10px',
                    color: '#F4F4F5',
                    fontSize: 10,
                    fontWeight: 600,
                    display: 'flex',
                    alignItems: 'center',
                    gap: 4,
                    whiteSpace: 'nowrap',
                    cursor: 'pointer',
                    boxShadow: '0 6px 16px rgba(0, 0, 0, 0.65)',
                    zIndex: 6,
                  }}
                >
                  {sub.icon}
                  <span>{sub.label}</span>
                </button>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};
