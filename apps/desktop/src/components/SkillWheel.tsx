import React, { useState, useEffect, useMemo, useRef } from 'react';
import {
  MessageSquare,
  Code2,
  Cpu,
  Sliders,
  Sparkles,
  Eye,
  GitBranch,
  ShieldCheck,
  RotateCcw,
  Terminal,
  Globe,
  Brain,
  KeyRound,
  Activity,
  Bot,
  Camera,
} from 'lucide-react';
import type { JunoState } from '../store/junoStore';
import './SkillWheel.css';

export type { JunoState };

export type ConsoleRoute =
  | 'chat'
  | 'code'
  | 'review'
  | 'verify'
  | 'agents'
  | 'tools'
  | 'browser'
  | 'system'
  | 'memory';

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

interface SubAction {
  id: string;
  label: string;
  shortcut?: string;
  icon: React.ReactNode;
  badge?: string;
  accent?: 'cyan' | 'emerald' | 'amber' | 'rose';
  onSelect: () => void;
}

interface QuadrantConfig {
  id: 'north' | 'east' | 'south' | 'west';
  label: string;
  angle: number;
  icon: React.ReactNode;
  defaultRoute: ConsoleRoute;
  subActions: SubAction[];
}

export interface SkillWheelProps {
  isOpen?: boolean;
  junoState?: JunoState;
  currentPet?: 'juno' | 'spongebob';
  activeBranch?: string;
  interruptedTasksCount?: number;
  pendingApproval?: boolean;
  taskProgress?: number;
  taskSeverity?: 'low' | 'medium' | 'high' | 'critical';
  onToggleWheel?: () => void;
  onNavigate?: (route: ConsoleRoute) => void;
  onTriggerAction?: (actionId: string) => void;
  onStartDrag?: () => void;
  onOrbMouseEnter?: () => void;
  onOrbMouseLeave?: () => void;
  // Legacy compatibility props for PetLayer.tsx
  character?: string;
  onSelectCharacter?: (char: string) => void;
  onAction?: (action: WheelAction) => void;
  onClose?: () => void;
  agentState?: string;
  notificationMode?: 'green' | 'yellow' | 'red';
  onTerminateTasks?: () => Promise<boolean>;
  onPetPosition?: (callback: (position: any) => void) => () => void;
}

/**
 * Generates an SVG annular sector (donut slice) path for pixel-accurate hover hit areas.
 */
function describeArcSector(
  cx: number,
  cy: number,
  innerR: number,
  outerR: number,
  startAngleDeg: number,
  endAngleDeg: number
): string {
  const toRad = (deg: number) => ((deg - 90) * Math.PI) / 180;
  const startOuter = {
    x: cx + outerR * Math.cos(toRad(startAngleDeg)),
    y: cy + outerR * Math.sin(toRad(startAngleDeg)),
  };
  const endOuter = {
    x: cx + outerR * Math.cos(toRad(endAngleDeg)),
    y: cy + outerR * Math.sin(toRad(endAngleDeg)),
  };
  const startInner = {
    x: cx + innerR * Math.cos(toRad(endAngleDeg)),
    y: cy + innerR * Math.sin(toRad(endAngleDeg)),
  };
  const endInner = {
    x: cx + innerR * Math.cos(toRad(startAngleDeg)),
    y: cy + innerR * Math.sin(toRad(startAngleDeg)),
  };

  const largeArc = endAngleDeg - startAngleDeg <= 180 ? 0 : 1;

  return [
    `M ${startOuter.x} ${startOuter.y}`,
    `A ${outerR} ${outerR} 0 ${largeArc} 1 ${endOuter.x} ${endOuter.y}`,
    `L ${startInner.x} ${startInner.y}`,
    `A ${innerR} ${innerR} 0 ${largeArc} 0 ${endInner.x} ${endInner.y}`,
    'Z',
  ].join(' ');
}

export const SkillWheel: React.FC<SkillWheelProps> = ({
  isOpen = false,
  junoState = 'IDLE',
  currentPet = 'juno',
  activeBranch = 'main',
  interruptedTasksCount = 0,
  pendingApproval = false,
  taskProgress = 0,
  taskSeverity = 'low',
  onToggleWheel = () => {},
  onNavigate = () => {},
  onTriggerAction = () => {},
  onStartDrag,
  onOrbMouseEnter,
  onOrbMouseLeave,
}) => {
  const [activeQuadrant, setActiveQuadrant] = useState<string | null>(null);
  const [eyeOffset, setEyeOffset] = useState({ x: 0, y: 0 });
  const closeHoverTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const dragStartRef = useRef<{ x: number; y: number } | null>(null);
  const didDragRef = useRef(false);

  const handleHoverEnter = (quadrantId?: string) => {
    if (closeHoverTimerRef.current) {
      clearTimeout(closeHoverTimerRef.current);
      closeHoverTimerRef.current = null;
    }
    if (quadrantId) {
      setActiveQuadrant(quadrantId);
    }
  };

  const handleHoverLeave = () => {
    if (closeHoverTimerRef.current) clearTimeout(closeHoverTimerRef.current);
    closeHoverTimerRef.current = setTimeout(() => {
      setActiveQuadrant(null);
    }, 120);
  };

  useEffect(() => {
    return () => {
      if (closeHoverTimerRef.current) clearTimeout(closeHoverTimerRef.current);
    };
  }, []);

  // Cursor-tracking eye parallax
  useEffect(() => {
    const handleMouseMove = (e: MouseEvent) => {
      if (junoState === 'NAP' || junoState === 'DIZZY') {
        setEyeOffset({ x: 0, y: 0 });
        return;
      }
      const centerX = window.innerWidth - 170;
      const centerY = window.innerHeight - 170;
      const dx = Math.max(-1, Math.min(1, (e.clientX - centerX) / 260));
      const dy = Math.max(-1, Math.min(1, (e.clientY - centerY) / 260));
      setEyeOffset({ x: dx * 3.5, y: dy * 2.8 });
    };

    window.addEventListener('mousemove', handleMouseMove, { passive: true });
    return () => window.removeEventListener('mousemove', handleMouseMove);
  }, [junoState]);

  // Keyboard navigation when wheel is open
  useEffect(() => {
    if (!isOpen) {
      setActiveQuadrant(null);
      return;
    }
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onToggleWheel();
      if (e.key === '1') onNavigate('chat');
      if (e.key === '2') onNavigate('code');
      if (e.key === '3') onNavigate('agents');
      if (e.key === '4') onNavigate('system');
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onToggleWheel, onNavigate]);

  const quadrants: QuadrantConfig[] = useMemo(
    () => [
      {
        id: 'north',
        label: 'Chat',
        angle: 0,
        icon: <MessageSquare size={14} />,
        defaultRoute: 'chat',
        subActions: [
          {
            id: 'quick-prompt',
            label: 'Juno Mix Chat',
            icon: <Sparkles size={13} />,
            accent: 'cyan',
            onSelect: () => onNavigate('chat'),
          },
          {
            id: 'screen-advise',
            label: 'Screen Advise',
            icon: <Eye size={13} />,
            badge: 'VISION',
            onSelect: () => onTriggerAction('screen:advise'),
          },
          {
            id: 'screen-capture',
            label: 'Snap Context',
            icon: <Camera size={13} />,
            onSelect: () => onTriggerAction('screen:capture'),
          },
        ],
      },
      {
        id: 'east',
        label: 'Code',
        angle: 90,
        icon: <Code2 size={14} />,
        defaultRoute: 'code',
        subActions: [
          {
            id: 'workspace',
            label: 'Workspace',
            badge: activeBranch,
            icon: <GitBranch size={13} />,
            onSelect: () => onTriggerAction('workspace:switch'),
          },
          {
            id: 'code-review',
            label: 'AI Code Review',
            icon: <ShieldCheck size={13} />,
            accent: 'emerald',
            onSelect: () => onNavigate('review'),
          },
          {
            id: 'verify-suite',
            label: 'Verify & Lint',
            icon: <Activity size={13} />,
            onSelect: () => onNavigate('verify'),
          },
          ...(interruptedTasksCount > 0
            ? [
                {
                  id: 'resume-dag',
                  label: 'Resume Task',
                  badge: `${interruptedTasksCount}`,
                  accent: 'amber' as const,
                  icon: <RotateCcw size={13} />,
                  onSelect: () => onTriggerAction('persistence:resume'),
                },
              ]
            : []),
        ],
      },
      {
        id: 'south',
        label: 'Agents',
        angle: 180,
        icon: <Cpu size={14} />,
        defaultRoute: 'agents',
        subActions: [
          {
            id: 'swarm-deliberate',
            label: 'Swarm Council',
            icon: <Cpu size={13} />,
            accent: 'cyan',
            onSelect: () => onNavigate('agents'),
          },
          {
            id: 'tools-runner',
            label: 'Sandbox Tools',
            icon: <Terminal size={13} />,
            badge: pendingApproval ? 'APPROVE' : undefined,
            accent: pendingApproval ? 'rose' : undefined,
            onSelect: () => onNavigate('tools'),
          },
          {
            id: 'browser-auto',
            label: 'Web Agent',
            icon: <Globe size={13} />,
            onSelect: () => onNavigate('browser'),
          },
        ],
      },
      {
        id: 'west',
        label: 'System',
        angle: 270,
        icon: <Sliders size={14} />,
        defaultRoute: 'system',
        subActions: [
          {
            id: 'second-brain',
            label: '3-Tier Memory',
            icon: <Brain size={13} />,
            onSelect: () => onNavigate('memory'),
          },
          {
            id: 'vault-keys',
            label: 'API Vault',
            badge: '0600',
            icon: <KeyRound size={13} />,
            onSelect: () => onTriggerAction('vault:open'),
          },
          {
            id: 'telemetry-gc',
            label: 'Telemetry & GC',
            icon: <Activity size={13} />,
            onSelect: () => onTriggerAction('system:gc'),
          },
          {
            id: 'persona-switch',
            label: 'Companion',
            icon: <Bot size={13} />,
            onSelect: () => onTriggerAction('pet:toggle'),
          },
        ],
      },
    ],
    [activeBranch, interruptedTasksCount, pendingApproval, onNavigate, onTriggerAction]
  );

  const activeConfig = quadrants.find((q) => q.id === activeQuadrant);
  // Desktop pet scale geometry:
  // Inner cutout: 84px (r=42), Quadrant ring: 192px (r=96), Orbital arc: 292px (r=146)
  const cx = 170;
  const cy = 170;
  const innerRadius = 42;
  const midRadius = 96;
  const outerRadius = 146;

  // Live telemetry progress ring around the Juno core (64px orb -> 72px ring)
  const ringRadius = 33;
  const ringCircumference = 2 * Math.PI * ringRadius;
  const strokeDashoffset =
    ringCircumference - (Math.min(100, Math.max(0, taskProgress)) / 100) * ringCircumference;

  return (
    <div className={`juno-anchor ${isOpen ? 'is-open' : 'is-idle'}`}>
      <div
        className={`juno-stage ${isOpen ? 'is-open' : 'is-idle'}`}
        data-state={junoState.toLowerCase()}
        data-severity={taskSeverity}
      >
        {/* Concentric Glassmorphic Radial Wheel Shell */}
        <div
          className="juno-wheel-shell"
          aria-hidden={!isOpen}
          onMouseLeave={handleHoverLeave}
        >
          <svg className="juno-wheel-svg" viewBox="0 0 340 340">
            <defs>
              <radialGradient id="wheelGlassGrad" cx="50%" cy="50%" r="50%">
                <stop offset="0%" stopColor="rgba(12, 15, 22, 0.94)" />
                <stop offset="75%" stopColor="rgba(16, 20, 30, 0.90)" />
                <stop offset="100%" stopColor="rgba(10, 12, 18, 0.86)" />
              </radialGradient>
            </defs>

            {/* Outer Orbital Submenu Arc (r=146) */}
            {activeConfig && (
              <g
                className="juno-orbital-arc"
                onMouseEnter={() => handleHoverEnter()}
              >
                <path
                  d={describeArcSector(
                    cx,
                    cy,
                    midRadius + 4,
                    outerRadius,
                    activeConfig.angle - 58,
                    activeConfig.angle + 58
                  )}
                  className="juno-orbital-bg"
                />
              </g>
            )}

            {/* 4 Primary Annular Quadrants (192px outer diameter, 84px inner cutout) */}
            {quadrants.map((q) => {
              const isHovered = activeQuadrant === q.id;
              const path = describeArcSector(
                cx,
                cy,
                innerRadius,
                midRadius,
                q.angle - 43.5,
                q.angle + 43.5
              );
              return (
                <path
                  key={q.id}
                  d={path}
                  className={`juno-sector ${isHovered ? 'is-hovered' : ''}`}
                  onMouseEnter={() => handleHoverEnter(q.id)}
                  onClick={() => q.defaultRoute && onNavigate(q.defaultRoute)}
                />
              );
            })}
          </svg>

          {/* Primary Quadrant Labels & Icons */}
          {quadrants.map((q) => {
            const rad = ((q.angle - 90) * Math.PI) / 180;
            const labelR = 69;
            const x = cx + labelR * Math.cos(rad);
            const y = cy + labelR * Math.sin(rad);
            const isHovered = activeQuadrant === q.id;

            return (
              <button
                key={q.id}
                type="button"
                className={`juno-quadrant-node ${isHovered ? 'is-hovered' : ''}`}
                style={{ left: `${x}px`, top: `${y}px` }}
                onMouseEnter={() => handleHoverEnter(q.id)}
                onFocus={() => handleHoverEnter(q.id)}
                onClick={() => onNavigate(q.defaultRoute)}
              >
                <span className="juno-quadrant-icon">{q.icon}</span>
                <span className="juno-quadrant-label">{q.label}</span>
                {q.id === 'east' && interruptedTasksCount > 0 && (
                  <span className="juno-alert-pip amber" />
                )}
                {q.id === 'south' && pendingApproval && (
                  <span className="juno-alert-pip rose" />
                )}
              </button>
            );
          })}

          {/* Orbital Submenu Pills along active outer arc */}
          {activeConfig &&
            activeConfig.subActions.map((sub, idx, arr) => {
              const spread = 86;
              const step = arr.length > 1 ? spread / (arr.length - 1) : 0;
              const itemAngle =
                arr.length === 1
                  ? activeConfig.angle
                  : activeConfig.angle - spread / 2 + idx * step;
              const rad = ((itemAngle - 90) * Math.PI) / 180;
              const subR = 123;
              const x = cx + subR * Math.cos(rad);
              const y = cy + subR * Math.sin(rad);

              return (
                <button
                  key={sub.id}
                  type="button"
                  className={`juno-sub-pill ${sub.accent ? `accent-${sub.accent}` : ''}`}
                  style={{
                    left: `${x}px`,
                    top: `${y}px`,
                    animationDelay: `${idx * 24}ms`,
                  }}
                  onMouseEnter={() => handleHoverEnter()}
                  onClick={sub.onSelect}
                >
                  <span className="juno-sub-icon">{sub.icon}</span>
                  <span className="juno-sub-text">{sub.label}</span>
                  {sub.badge && <span className="juno-sub-badge">{sub.badge}</span>}
                </button>
              );
            })}
        </div>

        {/* Central Juno Core Orb (60px idle / 64px wheel open, draggable) */}
        <button
          type="button"
          className="juno-core-orb"
          onPointerDown={(e) => {
            if (e.button !== 0) return;
            dragStartRef.current = { x: e.clientX, y: e.clientY };
            didDragRef.current = false;
          }}
          onPointerMove={(e) => {
            if (!dragStartRef.current || e.buttons !== 1 || didDragRef.current) return;
            const dist = Math.hypot(
              e.clientX - dragStartRef.current.x,
              e.clientY - dragStartRef.current.y
            );
            if (dist > 5) {
              didDragRef.current = true;
              dragStartRef.current = null;
              onStartDrag?.();
            }
          }}
          onPointerUp={() => {
            dragStartRef.current = null;
          }}
          onClick={() => {
            if (didDragRef.current) {
              didDragRef.current = false;
              return;
            }
            onToggleWheel();
          }}
          onMouseEnter={onOrbMouseEnter}
          onMouseLeave={onOrbMouseLeave}
          aria-label={isOpen ? 'Close Juno Skill Wheel' : 'Open Juno Skill Wheel (drag to move)'}
        >
          {/* Live Progress / Telemetry Ring */}
          <svg className="juno-telemetry-ring" viewBox="0 0 72 72">
            <circle className="ring-track" cx="36" cy="36" r={ringRadius} />
            {taskProgress > 0 && (
              <circle
                className="ring-progress"
                cx="36"
                cy="36"
                r={ringRadius}
                strokeDasharray={ringCircumference}
                strokeDashoffset={strokeDashoffset}
              />
            )}
          </svg>

          {currentPet === 'spongebob' ? (
            <img
              src="/assets/spongebob/walk1.png"
              alt="SpongeBob"
              width={42}
              height={42}
              draggable={false}
              style={{ objectFit: 'contain', pointerEvents: 'none' }}
            />
          ) : (
            <>
              {/* Forehead Optical Status LED */}
              <span className="juno-status-led" />

              {/* Expressive Juno Eyes */}
              <div
                className="juno-face-rig"
                style={{
                  transform: `translate3d(${eyeOffset.x}px, ${eyeOffset.y}px, 0)`,
                }}
              >
                {junoState === 'NAP' ? (
                  <div className="juno-eyes-nap">
                    <span className="nap-lid" />
                    <span className="nap-lid" />
                  </div>
                ) : junoState === 'DIZZY' ? (
                  <div className="juno-eyes-dizzy">
                    <span className="dizzy-x">✕</span>
                    <span className="dizzy-o" />
                  </div>
                ) : junoState === 'SUCCESS' ? (
                  <div className="juno-eyes-happy">
                    <span className="happy-arc" />
                    <span className="happy-arc" />
                  </div>
                ) : junoState === 'ERROR' ? (
                  <div className="juno-eyes-error">
                    <span className="err-eye left" />
                    <span className="err-eye right" />
                  </div>
                ) : (
                  <div className="juno-eyes-active">
                    <span className="juno-eye left">
                      <span className="juno-pupil" />
                    </span>
                    <span className="juno-eye right">
                      <span className="juno-pupil" />
                    </span>
                  </div>
                )}
              </div>
            </>
          )}
        </button>
      </div>
    </div>
  );
};

export default SkillWheel;
