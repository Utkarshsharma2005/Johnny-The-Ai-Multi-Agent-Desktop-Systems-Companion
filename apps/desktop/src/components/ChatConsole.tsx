import React, { useState, useRef, useEffect } from 'react';
import {
  MessageSquare,
  Terminal,
  Users,
  Settings as SettingsIcon,
  Send,
  Image as ImageIcon,
  Minimize2,
  Maximize2,
  RotateCcw,
  Minus,
  X,
  Square,
  ChevronLeft,
  ChevronRight,
  ChevronDown,
  Cpu,
  Activity,
  CheckCircle2,
  Flame,
  CornerDownLeft,
  Sparkles,
  AlertCircle,
  Zap,
  Bot,
  CheckCheck,
  XCircle
} from 'lucide-react';
import {
  ChatMessage,
  TelemetryData,
  ScreenState,
  RequirementState,
  ToolMetadata,
  ToolExecutionResult,
  VerificationReport,
  TaskState,
  BrowserStatusState,
  MemoryItem
} from '../hooks/useJohnnyApi';
import { MultiAgentPanel } from './MultiAgentPanel';
import { TaskExecutionPanel } from './TaskExecutionPanel';
import { MemoryPanel } from './MemoryPanel';
import { ScreenIntelligencePanel } from './ScreenIntelligencePanel';
import { ToolsPanel } from './ToolsPanel';
import { VerificationPanel } from './VerificationPanel';
import { BrowserPanel } from './BrowserPanel';
import { CodeFlowPanel } from './CodeFlowPanel';
import { ChatMessageRenderer } from './ChatMessageRenderer';
import { WorkspaceSelector } from './WorkspaceSelector';
import { CodeReviewPanel } from './CodeReviewPanel';
import { useJunoStore } from '../store/junoStore';

export type ConsoleMode = 'chat' | 'code' | 'agents' | 'tools' | 'browser' | 'system';

// ── Model Options Registry ────────────────────────────────────────────────────
interface ModelOptionItem {
  id: string;
  shortLabel: string;
  fullLabel: string;
  tag: string;
  tagColor: string;
  group: 'routing' | 'manual';
  hint: string;
  costTier: 1 | 2 | 3; // 1=cheap, 3=expensive
}

const MODEL_OPTIONS: ModelOptionItem[] = [
  {
    id: 'auto',
    shortLabel: 'Auto (Adaptive)',
    fullLabel: 'Auto — Adaptive Routing',
    tag: 'SMART',
    tagColor: '#FF9F0A',
    group: 'routing',
    hint: 'Routes by complexity: fast/code/plan/research',
    costTier: 1,
  },
  {
    id: 'nvidia/nemotron-3-ultra-550b-a55b',
    shortLabel: 'Nemotron Ultra 550B',
    fullLabel: 'NVIDIA Nemotron Ultra (550B)',
    tag: '550B',
    tagColor: '#30D158',
    group: 'manual',
    hint: 'Deep reasoning, architecture, multi-step synthesis',
    costTier: 3,
  },
  {
    id: 'nvidia/nemotron-3.5-lightning-30b-a3b',
    shortLabel: 'Lightning 30B',
    fullLabel: 'NVIDIA Nemotron Lightning (30B)',
    tag: 'FAST',
    tagColor: '#30D158',
    group: 'manual',
    hint: 'Sub-600ms, quick chat, triage, greetings',
    costTier: 1,
  },
  {
    id: 'poolside/laguna-xs-2.1',
    shortLabel: 'Laguna XS (Code)',
    fullLabel: 'Poolside Laguna XS 2.1',
    tag: 'CODE',
    tagColor: '#30D158',
    group: 'manual',
    hint: 'Specialized code gen, shell, file ops',
    costTier: 2,
  },
  {
    id: 'mistralai/mistral-large-4-1t-a52b',
    shortLabel: 'Mistral Large',
    fullLabel: 'Mistral Large (1T MoE)',
    tag: 'MoE',
    tagColor: '#30D158',
    group: 'manual',
    hint: 'General reasoning, document synthesis',
    costTier: 2,
  },
  {
    id: 'minimaxai/minimax-m3.1-flash',
    shortLabel: 'MiniMax Flash',
    fullLabel: 'MiniMax M3.1 Flash',
    tag: 'FLASH',
    tagColor: '#30D158',
    group: 'manual',
    hint: 'Ultra-lightweight, quick general tasks',
    costTier: 1,
  },
  {
    id: 'nvidia/nemotron-3.5-super-vl-120b-a12b',
    shortLabel: 'Nemotron VL (Vision)',
    fullLabel: 'NVIDIA Nemotron VL 120B',
    tag: 'VISION',
    tagColor: '#818cf8',
    group: 'manual',
    hint: 'Vision + multimodal, screen understanding',
    costTier: 3,
  },
];

// ── ModelOption dropdown item ─────────────────────────────────────────────────
const ModelOption: React.FC<{
  model: ModelOptionItem;
  isSelected: boolean;
  isHighlighted?: boolean;
  onSelect: () => void;
}> = ({ model, isSelected, isHighlighted, onSelect }) => {
  const costDots = Array.from({ length: 3 }, (_, i) => i < model.costTier);
  return (
    <button
      role="option"
      aria-selected={isSelected}
      onClick={onSelect}
      style={{
        width: '100%',
        display: 'flex',
        alignItems: 'flex-start',
        gap: 8,
        padding: '7px 10px',
        background: isSelected ? '#1C1C20' : isHighlighted ? '#222228' : 'transparent',
        border: 'none',
        borderBottom: '1px solid #1A1A1E',
        outline: isHighlighted ? '1px solid rgba(48,209,88,0.5)' : 'none',
        color: '#F4F4F5',
        cursor: 'pointer',
        textAlign: 'left',
        transition: 'background 80ms ease',
      }}
      onMouseEnter={(e) => { e.currentTarget.style.background = '#1A1A1E'; }}
      onMouseLeave={(e) => { e.currentTarget.style.background = isSelected ? '#1C1C20' : 'transparent'; }}
    >
      <span style={{
        width: 6, height: 6, borderRadius: '50%',
        background: model.tagColor, flexShrink: 0, marginTop: 4,
      }} />
      <div style={{ flex: 1, minWidth: 0 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 5, flexWrap: 'wrap' }}>
          <span style={{ fontSize: 12, fontWeight: 500, color: '#F4F4F5' }}>{model.shortLabel}</span>
          <span style={{
            fontSize: 9, fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.06em',
            padding: '1px 5px', borderRadius: 4,
            background: 'rgba(255,255,255,0.06)', color: '#A1A1AA',
          }}>{model.tag}</span>
        </div>
        <div style={{ fontSize: 10, color: '#6E6E73', marginTop: 1, lineHeight: 1.3 }}>{model.hint}</div>
        <div style={{ display: 'flex', gap: 2, marginTop: 3 }}>
          {costDots.map((filled, i) => (
            <span key={i} style={{
              width: 5, height: 5, borderRadius: 1,
              background: filled ? '#30D158' : '#26262A',
            }} />
          ))}
          <span style={{ fontSize: 9, color: '#6E6E73', marginLeft: 4 }}>
            {model.costTier === 1 ? 'low cost' : model.costTier === 2 ? 'mid cost' : 'high cost'}
          </span>
        </div>
      </div>
      {isSelected && (
        <span style={{ color: '#30D158', fontSize: 12, flexShrink: 0 }}>✓</span>
      )}
    </button>
  );
};

// ── Command Approval Card (inline in chat, not popup) ────────────────────────
interface PendingCommand {
  id: string;
  command: string;
  cwd?: string;
  riskLevel: 'safe' | 'moderate' | 'danger';
  resolveApprove: () => void;
  resolveDeny: () => void;
}

const RISK_CONFIG = {
  safe:     { color: '#30D158', bg: 'rgba(48,209,88,0.08)',   label: 'Safe',     icon: '✓' },
  moderate: { color: '#FF9F0A', bg: 'rgba(255,159,10,0.08)',  label: 'Moderate', icon: '⚠' },
  danger:   { color: '#FF453A', bg: 'rgba(255,69,58,0.08)',   label: 'High Risk',icon: '⛔' },
};

function detectRisk(cmd: string): 'safe' | 'moderate' | 'danger' {
  const c = cmd.toLowerCase();
  if (/rm.*-rf|dd|format|mkfs|sudo.*rm|chmod -R 777/.test(c)) return 'danger';
  if (/rm|mv|cp|chmod|chown|npm install|pip install|apt|systemctl/.test(c)) return 'moderate';
  return 'safe';
}

const CommandApprovalCard: React.FC<{
  pending: PendingCommand;
  onApprove: () => void;
  onDeny: () => void;
}> = ({ pending, onApprove, onDeny }) => {
  const risk = RISK_CONFIG[pending.riskLevel];
  return (
    <div style={{
      marginTop: 10,
      border: `1px solid ${risk.color}44`,
      borderRadius: 10,
      overflow: 'hidden',
      background: risk.bg,
    }}>
      {/* Header */}
      <div style={{
        display: 'flex', alignItems: 'center', gap: 8,
        padding: '8px 12px',
        borderBottom: `1px solid ${risk.color}22`,
      }}>
        <Terminal size={13} style={{ color: risk.color, flexShrink: 0 }} />
        <span style={{ fontSize: 11, fontWeight: 700, color: risk.color, textTransform: 'uppercase', letterSpacing: '0.08em' }}>
          {risk.icon} {risk.label} · Run Command?
        </span>
      </div>

      {/* Command preview */}
      <div style={{ padding: '10px 12px' }}>
        <div style={{
          fontFamily: 'monospace', fontSize: 12, color: '#F4F4F5',
          background: '#0A0A0B', padding: '8px 10px', borderRadius: 6,
          border: '1px solid #26262A', lineHeight: 1.4,
          wordBreak: 'break-all', whiteSpace: 'pre-wrap',
        }}>
          <span style={{ color: '#6E6E73', userSelect: 'none' }}>$ </span>
          {pending.command}
        </div>
        {pending.cwd && (
          <div style={{ fontSize: 10, color: '#6E6E73', marginTop: 4 }}>
            📁 Working directory: <code style={{ color: '#A1A1AA' }}>{pending.cwd}</code>
          </div>
        )}
        <div style={{ fontSize: 10, color: '#6E6E73', marginTop: 4 }}>
          Johnny wants to run this command on your machine. Review it carefully before allowing.
        </div>
      </div>

      {/* Action buttons */}
      <div style={{
        display: 'flex', gap: 8, padding: '8px 12px',
        borderTop: `1px solid ${risk.color}22`,
      }}>
        <button
          onClick={onApprove}
          style={{
            flex: 1, height: 32, borderRadius: 6,
            background: pending.riskLevel === 'danger' ? 'transparent' : '#30D158',
            border: pending.riskLevel === 'danger' ? `1px solid #30D158` : 'none',
            color: pending.riskLevel === 'danger' ? '#30D158' : '#000',
            fontSize: 12, fontWeight: 600, cursor: 'pointer',
            transition: 'all 120ms ease',
          }}
        >
          ✓ Allow Once
        </button>
        <button
          onClick={onDeny}
          style={{
            flex: 1, height: 32, borderRadius: 6,
            background: 'transparent',
            border: '1px solid #26262A',
            color: '#A1A1AA',
            fontSize: 12, fontWeight: 600, cursor: 'pointer',
            transition: 'all 120ms ease',
          }}
          onMouseEnter={(e) => { e.currentTarget.style.borderColor = '#FF453A'; e.currentTarget.style.color = '#FF453A'; }}
          onMouseLeave={(e) => { e.currentTarget.style.borderColor = '#26262A'; e.currentTarget.style.color = '#A1A1AA'; }}
        >
          ✗ Deny
        </button>
      </div>
    </div>
  );
};

// ── Tool Execution Card Component ─────────────────────────────────────────────
const ToolExecutionCard: React.FC<{ execution: import('../hooks/useJohnnyApi').ToolExecutionItem }> = ({ execution }) => {
  const [expanded, setExpanded] = React.useState(false);
  const resultStr = typeof execution.result === 'string'
    ? execution.result
    : JSON.stringify(execution.result, null, 2);

  return (
    <div
      style={{
        border: `1px solid ${execution.success ? 'rgba(48, 209, 88, 0.3)' : 'rgba(255, 69, 58, 0.3)'}`,
        borderRadius: 8,
        overflow: 'hidden',
        background: '#0A0A0B',
      }}
    >
      {/* Header row */}
      <button
        type="button"
        aria-expanded={expanded}
        onClick={() => setExpanded(!expanded)}
        style={{
          width: '100%',
          border: 'none',
          textAlign: 'left',
          display: 'flex',
          alignItems: 'center',
          gap: 8,
          padding: '7px 10px',
          background: execution.success ? 'rgba(48, 209, 88, 0.06)' : 'rgba(255, 69, 58, 0.06)',
          cursor: 'pointer',
          userSelect: 'none',
        }}
      >
        <Terminal size={12} style={{ color: execution.success ? '#30D158' : '#FF453A', flexShrink: 0 }} />
        <span style={{ fontSize: 11, fontWeight: 600, color: '#F4F4F5', flex: 1, fontFamily: 'monospace' }}>
          {execution.tool}
        </span>
        <span style={{
          fontSize: 9, fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.06em',
          padding: '1px 6px', borderRadius: 4,
          background: execution.success ? 'rgba(48, 209, 88, 0.15)' : 'rgba(255, 69, 58, 0.15)',
          color: execution.success ? '#30D158' : '#FF453A',
        }}>
          {execution.success ? 'OK' : 'FAIL'}
        </span>
        <span style={{ fontSize: 10, color: '#6E6E73' }}>{execution.latency_ms}ms</span>
        <span style={{ fontSize: 10, color: '#6E6E73' }}>{expanded ? '▲' : '▼'}</span>
      </button>

      {/* Collapsible output */}
      {expanded && (
        <div
          style={{
            padding: '8px 10px',
            background: '#0A0A0B',
            borderTop: '1px solid #1A1A1E',
            fontFamily: 'monospace',
            fontSize: 11,
            color: '#A1A1AA',
            whiteSpace: 'pre-wrap',
            wordBreak: 'break-all',
            maxHeight: 200,
            overflowY: 'auto',
            lineHeight: 1.5,
          }}
        >
          {/* Args row */}
          {Object.keys(execution.arguments).length > 0 && (
            <div style={{ marginBottom: 6, color: '#6E6E73' }}>
              $ {Object.entries(execution.arguments).map(([k, v]) => `${k}=${JSON.stringify(v)}`).join(' ')}
            </div>
          )}
          {resultStr || '(no output)'}
        </div>
      )}
    </div>
  );
};

export interface ChatConsoleProps {
  messages: ChatMessage[];
  onSendMessage: (prompt: string, imagePath?: string, modelId?: string) => void;
  isProcessing: boolean;
  telemetry: TelemetryData | null;
  todayTokens?: number;
  screenState?: ScreenState | null;
  fetchScreenState?: () => Promise<void>;
  setScreenMode?: (mode: string) => Promise<void>;
  triggerScreenCapture?: (forceEscalate?: boolean, promptContext?: string) => Promise<void>;
  toggleScreenPause?: () => Promise<void>;
  requirementState?: RequirementState | null;
  fetchRequirementState?: () => Promise<void>;
  compileRequirements?: (goal: string) => Promise<void>;
  lockRequirements?: (answers: Record<string, string>) => Promise<void>;
  resetRequirements?: () => Promise<void>;
  toolsList?: ToolMetadata[];
  fetchTools?: () => Promise<void>;
  executeTool?: (toolName: string, args: Record<string, any>, userApproved?: boolean) => Promise<ToolExecutionResult>;
  lastToolResult?: ToolExecutionResult | null;
  verificationReport?: VerificationReport | null;
  runVerification?: (checks?: string[]) => Promise<VerificationReport | null>;
  tasksList?: TaskState[];
  activeTask?: TaskState | null;
  fetchTasks?: () => Promise<void>;
  createTask?: (goal: string, locked?: Record<string, any>) => Promise<TaskState | null>;
  executeTask?: (taskId: string) => Promise<TaskState | null>;
  browserStatus?: BrowserStatusState | null;
  fetchBrowserStatus?: () => Promise<any>;
  navigateBrowser?: (url: string) => Promise<any>;
  executeBrowserAction?: (action: string, selector?: string, text?: string) => Promise<any>;
  memoryItems?: MemoryItem[];
  queryMemory?: (term?: string, tier?: string) => Promise<any>;
  recordMemory?: (tier: string, key: string, value: string, tags?: string[]) => Promise<boolean>;
  clearMemoryTier?: (tier: string) => Promise<boolean>;
  onStopGenerating?: () => void;
  onClose: () => void;
  defaultTab?: string;
  character?: string;
  onSelectCharacter?: (char: string) => void;
  onOpenApiSetup?: () => void;
}

const EXAMPLE_PROMPTS = [
  {
    title: 'Introduce Johnny',
    prompt: 'Hi Johnny! Introduce yourself, your capabilities, and what you can do on my desktop.',
    subtitle: 'Learn about Johnny\'s native Linux agent companion features',
  },
  {
    title: 'Multi-Agent Deliberation',
    prompt: 'How does Johnny coordinate multiple models like Nemotron, DeepSeek, and Mistral in a consensus debate?',
    subtitle: 'Explore the multi-model evidence merger and consensus engine',
  },
  {
    title: 'System Diagnostics Script',
    prompt: 'Write a concise Python script using psutil to inspect my system memory, CPU load, and disk space.',
    subtitle: 'Generate clean production code ready to execute',
  },
];

export const ChatConsole: React.FC<ChatConsoleProps> = ({
  messages,
  onSendMessage,
  isProcessing,
  telemetry,
  todayTokens = 0,
  screenState,
  fetchScreenState,
  setScreenMode,
  triggerScreenCapture,
  toggleScreenPause,
  requirementState,
  fetchRequirementState,
  compileRequirements,
  lockRequirements,
  resetRequirements,
  toolsList,
  fetchTools,
  executeTool,
  lastToolResult,
  verificationReport,
  runVerification,
  tasksList,
  activeTask,
  fetchTasks,
  createTask,
  executeTask,
  browserStatus,
  fetchBrowserStatus,
  navigateBrowser,
  executeBrowserAction,
  memoryItems,
  queryMemory,
  recordMemory,
  clearMemoryTier,
  onStopGenerating,
  onClose,
  defaultTab = 'chat',
  character = 'spongebob',
  onSelectCharacter,
  onOpenApiSetup,
}) => {
  // Map incoming tab to console modes while keeping 'chat' as default fallback
  const mapTabToMode = (tab: string): ConsoleMode => {
    if (tab === 'tasks' || tab === 'reqs' || tab === 'verify' || tab === 'review' || tab === 'code') return 'code';
    if (tab === 'models' || tab === 'agents') return 'agents';
    if (tab === 'tools') return 'tools';
    if (tab === 'browser') return 'browser';
    if (tab === 'settings' || tab === 'system' || tab === 'screen' || tab === 'memory' || tab === 'telemetry') return 'system';
    return 'chat';
  };

  const currentPet = useJunoStore((s) => s.currentPet);
  const setPet = useJunoStore((s) => s.setPet);

  const [mode, setMode] = useState<ConsoleMode>(() => mapTabToMode(defaultTab));
  const [codeSubTab, setCodeSubTab] = useState<'flow' | 'review' | 'verify'>(() =>
    defaultTab === 'review' ? 'review' : defaultTab === 'verify' ? 'verify' : 'flow'
  );

  useEffect(() => {
    if (defaultTab) {
      setMode(mapTabToMode(defaultTab));
      if (defaultTab === 'review') setCodeSubTab('review');
      else if (defaultTab === 'verify') setCodeSubTab('verify');
      else if (defaultTab === 'code' || defaultTab === 'tasks' || defaultTab === 'reqs') setCodeSubTab('flow');
    }
  }, [defaultTab]);
  const [inputText, setInputText] = useState('');
  const [imagePath, setImagePath] = useState('');
  const [showImagePathInput, setShowImagePathInput] = useState(false);
  const [isSidebarOpen, setIsSidebarOpen] = useState(true);
  const [isRightPanelOpen, setIsRightPanelOpen] = useState(true);
  const [selectedModel, setSelectedModel] = useState<string>("auto");
  const [modelOptions, setModelOptions] = useState<ModelOptionItem[]>(MODEL_OPTIONS);
  const [providerName, setProviderName] = useState<string>("NVIDIA NIM");
  const [showModelDropdown, setShowModelDropdown] = useState(false);
  const modelReqIdRef = useRef<number>(0);

  useEffect(() => {
    const loadModels = async () => {
      const reqId = ++modelReqIdRef.current;
      try {
        const res = await fetch('http://127.0.0.1:8000/api/v1/chat/models');
        if (res.ok && reqId === modelReqIdRef.current) {
          const data = await res.json();
          if (Array.isArray(data.models) && data.models.length > 0) {
            const normalized: ModelOptionItem[] = data.models.map((m: any) => ({
              id: m.id,
              shortLabel: m.shortLabel || m.name || m.id.split('/').pop(),
              fullLabel: m.fullLabel || m.name || m.id,
              tag: m.tag || 'MODEL',
              tagColor: m.tagColor || '#30D158',
              group: m.id === 'auto' ? 'routing' : (m.group || 'manual'),
              hint: m.hint || m.description || 'Dynamic model',
              costTier: m.costTier || 2,
            }));
            setModelOptions(normalized);
            setSelectedModel((cur) => (normalized.some((m) => m.id === cur) ? cur : 'auto'));
          }
          if (data.provider) setProviderName(data.provider);
        }
      } catch {}
    };
    loadModels();
    const handler = () => loadModels();
    window.addEventListener('johnny:models-updated', handler);
    return () => window.removeEventListener('johnny:models-updated', handler);
  }, []);
  const [dropdownPos, setDropdownPos] = useState<{ top?: number; bottom?: number; left: number; width: number } | null>(null);
  const [highlightedIndex, setHighlightedIndex] = useState<number>(0);
  const modelDropdownRef = useRef<HTMLDivElement | null>(null);
  const [pendingCommands, setPendingCommands] = useState<PendingCommand[]>([]);

  const toggleModelDropdown = () => {
    if (!showModelDropdown && modelDropdownRef.current) {
      const rect = modelDropdownRef.current.getBoundingClientRect();
      const spaceAbove = rect.top;
      const spaceBelow = window.innerHeight - rect.bottom;
      if (spaceAbove > 280 || spaceAbove > spaceBelow) {
        setDropdownPos({
          bottom: window.innerHeight - rect.top + 6,
          left: Math.max(12, rect.left),
          width: Math.max(220, rect.width),
        });
      } else {
        setDropdownPos({
          top: rect.bottom + 6,
          left: Math.max(12, rect.left),
          width: Math.max(220, rect.width),
        });
      }
      const curIdx = modelOptions.findIndex(m => m.id === selectedModel);
      setHighlightedIndex(curIdx >= 0 ? curIdx : 0);
      setShowModelDropdown(true);
    } else {
      setShowModelDropdown(false);
    }
  };

  const handleDropdownKeyDown = (e: React.KeyboardEvent) => {
    if (!showModelDropdown) {
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp' || e.key === 'Enter') {
        e.preventDefault();
        toggleModelDropdown();
      }
      return;
    }

    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setHighlightedIndex(prev => (prev + 1) % modelOptions.length);
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setHighlightedIndex(prev => (prev - 1 + modelOptions.length) % modelOptions.length);
    } else if (e.key === 'Enter') {
      e.preventDefault();
      const chosen = modelOptions[highlightedIndex];
      if (chosen) {
        setSelectedModel(chosen.id);
        setShowModelDropdown(false);
      }
    } else if (e.key === 'Escape') {
      e.preventDefault();
      setShowModelDropdown(false);
    }
  };

  const messagesEndRef = useRef<HTMLDivElement | null>(null);

  // Sync external defaultTab changes
  useEffect(() => {
    if (defaultTab) {
      setMode(mapTabToMode(defaultTab));
    }
  }, [defaultTab]);

  // Window dimension & resizing
  const clampDimensions = (w: number, h: number) => ({
    width: Math.max(520, Math.min(window.innerWidth - 120, w)),
    height: Math.max(480, Math.min(window.innerHeight - 30, h)),
  });

  const [dimensions, setDimensions] = useState<{ width: number; height: number }>(() => {
    const rawW = parseInt(localStorage.getItem('johnny_console_width') ?? '940', 10);
    const rawH = parseInt(localStorage.getItem('johnny_console_height') ?? '680', 10);
    return clampDimensions(rawW, rawH);
  });
  const [isResizing, setIsResizing] = useState(false);
  const [isMaximized, setIsMaximized] = useState(false);
  const savedDimensionsRef = useRef<{ width: number; height: number } | null>(null);
  const resizeStartRef = useRef<{ x: number; y: number; w: number; h: number } | null>(null);

  const toggleMaximize = () => {
    if (isMaximized) {
      const restored = savedDimensionsRef.current
        ? clampDimensions(savedDimensionsRef.current.width, savedDimensionsRef.current.height)
        : clampDimensions(940, 680);
      setDimensions(restored);
      setIsMaximized(false);
    } else {
      savedDimensionsRef.current = { ...dimensions };
      const maxW = Math.max(640, window.innerWidth - 80);
      const maxH = Math.max(500, window.innerHeight - 20);
      setDimensions({ width: maxW, height: maxH });
      setIsMaximized(true);
    }
  };

  const resetDimensions = () => {
    setIsMaximized(false);
    const clamped = clampDimensions(940, 680);
    setDimensions(clamped);
    try {
      localStorage.setItem('johnny_console_width', clamped.width.toString());
      localStorage.setItem('johnny_console_height', clamped.height.toString());
    } catch {}
  };

  const startResizing = (e: React.MouseEvent, corner: 'top-left' | 'bottom-left' | 'bottom-right') => {
    e.preventDefault();
    e.stopPropagation();
    setIsResizing(true);
    resizeStartRef.current = { x: e.clientX, y: e.clientY, w: dimensions.width, h: dimensions.height };

    const handleMouseMove = (moveEvent: MouseEvent) => {
      if (!resizeStartRef.current) return;
      const dx = moveEvent.clientX - resizeStartRef.current.x;
      const dy = moveEvent.clientY - resizeStartRef.current.y;
      let newW = resizeStartRef.current.w;
      let newH = resizeStartRef.current.h;

      if (corner === 'bottom-left' || corner === 'top-left') newW -= dx;
      if (corner === 'bottom-right') newW += dx;
      if (corner === 'top-left') newH -= dy;
      else newH += dy;

      const clamped = clampDimensions(newW, newH);
      setDimensions(clamped);
      try {
        localStorage.setItem('johnny_console_width', clamped.width.toString());
        localStorage.setItem('johnny_console_height', clamped.height.toString());
      } catch {}
    };

    const handleMouseUp = () => {
      setIsResizing(false);
      resizeStartRef.current = null;
      window.removeEventListener('mousemove', handleMouseMove);
      window.removeEventListener('mouseup', handleMouseUp);
    };

    window.addEventListener('mousemove', handleMouseMove);
    window.addEventListener('mouseup', handleMouseUp);
  };

  // Auto-scroll chat to latest message
  useEffect(() => {
    if (mode === 'chat') {
      messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [messages, mode]);

  // Global Esc to close console (ignored when model dropdown is open)
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (showModelDropdown) {
          setShowModelDropdown(false);
        } else {
          onClose();
        }
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [onClose, showModelDropdown]);

  // Close model dropdown on outside click
  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (modelDropdownRef.current && !modelDropdownRef.current.contains(e.target as Node)) {
        setShowModelDropdown(false);
      }
    };
    if (showModelDropdown) document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, [showModelDropdown]);

  const handleSubmit = (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    const cleanPrompt = inputText.trim();
    const cleanImage = imagePath.trim();
    if (!cleanPrompt && !cleanImage) return;
    onSendMessage(cleanPrompt, cleanImage || undefined, selectedModel);
    setInputText('');
    setImagePath('');
    setShowImagePathInput(false);
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSubmit();
    }
  };

  const handleExampleClick = (prompt: string) => {
    onSendMessage(prompt, undefined, selectedModel);
  };

  // Token budget calculations (100k cap)
  const tokenBudget = 100000;
  const tokenPercentage = Math.min(100, Math.round((todayTokens / tokenBudget) * 100));

  return (
    <div
      id="chat-console"
      tabIndex={-1}
      style={{
        position: 'relative',
        display: 'flex',
        flexDirection: 'column',
        width: dimensions.width,
        height: dimensions.height,
        background: '#0A0A0B',
        border: '1px solid #26262A',
        borderRadius: 12,
        boxShadow: '0 16px 48px rgba(0, 0, 0, 0.85)',
        overflow: 'hidden',
        color: '#F4F4F5',
        fontFamily: "'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', system-ui, sans-serif",
        userSelect: isResizing ? 'none' : 'auto',
      }}
    >
      {/* Resize handles */}
      <div onMouseDown={(e) => startResizing(e, 'top-left')} className="resize-handle top-left" title="Resize" />
      <div onMouseDown={(e) => startResizing(e, 'bottom-left')} className="resize-handle bottom-left" title="Resize" />
      <div onMouseDown={(e) => startResizing(e, 'bottom-right')} className="resize-handle bottom-right" title="Resize" />

      {/* ── TOP HEADER ── */}
      <div
        data-tauri-drag-region="true"
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          height: 48,
          padding: '0 16px',
          background: '#0A0A0B',
          borderBottom: '1px solid #26262A',
          cursor: 'grab',
          flexShrink: 0,
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          {/* Brand mark */}
          <div
            style={{
              width: 28,
              height: 28,
              borderRadius: 6,
              background: '#17171A',
              border: '1px solid #26262A',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              fontSize: 14,
            }}
          >
            🐾
          </div>
          <div style={{ display: 'flex', alignItems: 'baseline', gap: 8 }}>
            <span style={{ fontSize: 14, fontWeight: 600, color: '#F4F4F5', letterSpacing: '-0.01em' }}>Johnny</span>
            <span style={{ fontSize: 11, fontWeight: 600, color: '#6E6E73', textTransform: 'uppercase', letterSpacing: '0.08em' }}>
              Companion
            </span>
          </div>

          {/* Real Model Badge - shows selected model */}
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: 6,
              padding: '2px 8px',
              borderRadius: 6,
              background: '#17171A',
              border: '1px solid #26262A',
              fontSize: 11,
              color: '#A1A1AA',
            }}
          >
            <span
              style={{
                width: 6,
                height: 6,
                borderRadius: '50%',
                background: isProcessing ? '#FF9F0A' : '#30D158',
              }}
            />
            <span>
              {selectedModel === 'auto'
                ? 'Auto (Adaptive)'
                : selectedModel === 'nvidia/nemotron-3-ultra-550b-a55b'
                ? 'Nemotron Ultra (550B)'
                : selectedModel === 'nvidia/nemotron-3.5-lightning-30b-a3b'
                ? 'Nemotron Lightning (30B)'
                : selectedModel === 'poolside/laguna-xs-2.1'
                ? 'Laguna XS'
                : selectedModel === 'mistralai/mistral-large-4-1t-a52b'
                ? 'Mistral Large'
                : selectedModel === 'minimaxai/minimax-m3.1-flash'
                ? 'MiniMax Flash'
                : selectedModel === 'nvidia/nemotron-3.5-super-vl-120b-a12b'
                ? 'Nemotron VL (120B)'
                : selectedModel}
            </span>
          </div>
        </div>

        {/* Window controls */}
        <div style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
          <button
            onClick={resetDimensions}
            style={{
              width: 32,
              height: 32,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              background: 'transparent',
              border: 'none',
              borderRadius: 6,
              color: '#A1A1AA',
              cursor: 'pointer',
              transition: 'background 120ms ease',
            }}
            title="Reset Standard Size"
          >
            <RotateCcw size={14} />
          </button>
          <button
            onClick={toggleMaximize}
            style={{
              width: 32,
              height: 32,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              background: 'transparent',
              border: 'none',
              borderRadius: 6,
              color: '#A1A1AA',
              cursor: 'pointer',
              transition: 'background 120ms ease',
            }}
            title={isMaximized ? 'Restore' : 'Maximize'}
          >
            {isMaximized ? <Minimize2 size={14} /> : <Maximize2 size={14} />}
          </button>
          <button
            onClick={onClose}
            style={{
              width: 32,
              height: 32,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              background: 'transparent',
              border: 'none',
              borderRadius: 6,
              color: '#A1A1AA',
              cursor: 'pointer',
              transition: 'background 120ms ease',
            }}
            title="Minimize to pet"
          >
            <Minus size={14} />
          </button>
          <button
            onClick={onClose}
            style={{
              width: 32,
              height: 32,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              background: 'transparent',
              border: 'none',
              borderRadius: 6,
              color: '#FF453A',
              cursor: 'pointer',
              transition: 'background 120ms ease',
            }}
            title="Close (Esc)"
          >
            <X size={15} />
          </button>
        </div>
      </div>

      {/* ── 3-PANEL BODY ── */}
      <div style={{ display: 'flex', flex: 1, minHeight: 0, overflow: 'hidden' }}>
        {/* 1. LEFT SIDEBAR (240px or collapsed) */}
        <aside
          style={{
            width: isSidebarOpen ? 240 : 56,
            background: '#111113',
            borderRight: '1px solid #26262A',
            display: 'flex',
            flexDirection: 'column',
            justifyContent: 'space-between',
            flexShrink: 0,
            transition: 'width 180ms ease',
            overflow: 'hidden',
          }}
        >
          {/* Top navigation */}
          <div style={{ padding: '12px 8px', display: 'flex', flexDirection: 'column', gap: 4 }}>
            {[
              { id: 'chat', label: 'Chat', icon: <MessageSquare size={16} /> },
              { id: 'code', label: 'Code', icon: <Terminal size={16} /> },
              { id: 'agents', label: 'Agents', icon: <Users size={16} /> },
              { id: 'system', label: 'System', icon: <SettingsIcon size={16} /> },
            ].map((item) => {
              const active = mode === item.id;
              return (
                <button
                  key={item.id}
                  onClick={() => setMode(item.id as ConsoleMode)}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: 12,
                    height: 36,
                    padding: '0 12px',
                    borderRadius: 8,
                    border: active ? '1px solid #26262A' : '1px solid transparent',
                    background: active ? '#17171A' : 'transparent',
                    color: active ? '#F4F4F5' : '#A1A1AA',
                    fontSize: 13,
                    fontWeight: active ? 600 : 500,
                    cursor: 'pointer',
                    transition: 'all 120ms ease',
                    textAlign: 'left',
                    width: '100%',
                  }}
                  title={item.label}
                >
                  <span style={{ color: active ? '#FFFFFF' : '#A1A1AA', flexShrink: 0 }}>{item.icon}</span>
                  {isSidebarOpen && <span>{item.label}</span>}
                </button>
              );
            })}
          </div>

          {/* Middle context / recent list */}
          {isSidebarOpen && mode === 'chat' && (
            <div style={{ padding: '0 12px', flex: 1, overflowY: 'auto' }}>
              <div
                style={{
                  fontSize: 11,
                  fontWeight: 600,
                  textTransform: 'uppercase',
                  letterSpacing: '0.08em',
                  color: '#6E6E73',
                  marginBottom: 8,
                }}
              >
                Active Session
              </div>
              <div
                style={{
                  padding: '10px 12px',
                  borderRadius: 8,
                  background: '#17171A',
                  border: '1px solid #26262A',
                  fontSize: 12,
                  color: '#A1A1AA',
                  lineHeight: 1.4,
                  cursor: 'default',
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 4 }}>
                  <span style={{ fontWeight: 600, color: '#F4F4F5', fontSize: 12 }}>Current Session</span>
                  <span style={{
                    fontSize: 10, fontWeight: 600,
                    padding: '1px 6px', borderRadius: 10,
                    background: messages.length > 0 ? 'rgba(48,209,88,0.12)' : '#26262A',
                    color: messages.length > 0 ? '#30D158' : '#6E6E73',
                  }}>
                    {messages.length} msg{messages.length !== 1 ? 's' : ''}
                  </span>
                </div>
                {messages.length > 0 ? (
                  <div style={{ fontSize: 11, color: '#6E6E73', lineHeight: 1.4 }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 4, marginBottom: 2 }}>
                      <span style={{ color: messages[messages.length - 1].sender === 'user' ? '#A1A1AA' : '#818cf8' }}>
                        {messages[messages.length - 1].sender === 'user' ? '→ You' : '← Johnny'}
                      </span>
                    </div>
                    <div style={{
                      overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap',
                      maxWidth: '100%', fontSize: 10, color: '#4A4A50',
                    }}>
                      {messages[messages.length - 1].text.slice(0, 60)}{messages[messages.length - 1].text.length > 60 ? '…' : ''}
                    </div>
                  </div>
                ) : (
                  <div style={{ fontSize: 11, color: '#4A4A50' }}>No messages yet — say hi!</div>
                )}
              </div>

              {/* ── MODEL SELECTOR ── */}
              <div style={{ marginTop: 16 }}>
                <div
                  style={{
                    fontSize: 11,
                    fontWeight: 600,
                    textTransform: 'uppercase',
                    letterSpacing: '0.08em',
                    color: '#6E6E73',
                    marginBottom: 8,
                    display: 'flex',
                    alignItems: 'center',
                    gap: 6,
                  }}
                >
                  <span>Model</span>
                  {selectedModel !== 'auto' && (
                    <span style={{
                      fontSize: 9, fontWeight: 600, textTransform: 'uppercase',
                      letterSpacing: '0.05em', padding: '1px 5px', borderRadius: 4,
                      background: 'rgba(255,159,10,0.15)', color: '#FF9F0A',
                    }}>manual</span>
                  )}
                  {selectedModel === 'auto' && (
                    <span style={{
                      fontSize: 9, fontWeight: 600, textTransform: 'uppercase',
                      letterSpacing: '0.05em', padding: '1px 5px', borderRadius: 4,
                      background: 'rgba(48,209,88,0.12)', color: '#30D158',
                    }}>adaptive</span>
                  )}
                </div>
                <div ref={modelDropdownRef} style={{ position: 'relative' }}>
                  <button
                    onClick={toggleModelDropdown}
                    onKeyDown={handleDropdownKeyDown}
                    style={{
                      width: '100%',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      padding: '7px 10px',
                      borderRadius: 8,
                      background: '#17171A',
                      border: `1px solid ${showModelDropdown ? '#323238' : '#26262A'}`,
                      color: '#F4F4F5',
                      fontSize: 12,
                      fontWeight: 500,
                      cursor: 'pointer',
                      transition: 'border-color 120ms ease',
                      outline: 'none',
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', gap: 7, minWidth: 0 }}>
                      <span style={{
                        width: 6, height: 6, borderRadius: '50%', flexShrink: 0,
                        background: selectedModel === 'auto' ? '#FF9F0A' : '#30D158',
                      }} />
                      <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', fontSize: 12 }}>
                        {modelOptions.find(m => m.id === selectedModel)?.shortLabel ?? 'Auto'}
                      </span>
                    </div>
                    <ChevronDown size={12} style={{
                      color: '#6E6E73', flexShrink: 0,
                      transform: showModelDropdown ? 'rotate(180deg)' : 'none',
                      transition: 'transform 150ms ease',
                    }} />
                  </button>

                  {/* Fixed position portal-like dropdown: immune to sidebar scroll/overflow clipping */}
                  {showModelDropdown && dropdownPos && (
                    <div
                      style={{
                        position: 'fixed',
                        top: dropdownPos.top,
                        bottom: dropdownPos.bottom,
                        left: dropdownPos.left,
                        width: dropdownPos.width,
                        background: '#111113',
                        border: '1px solid #2E2E33',
                        borderRadius: 10,
                        zIndex: 99999,
                        boxShadow: '0 12px 36px rgba(0,0,0,0.9), 0 0 0 1px rgba(255,255,255,0.06)',
                        maxHeight: 280,
                        overflowY: 'auto',
                      }}
                      tabIndex={-1}
                      onKeyDown={handleDropdownKeyDown}
                    >
                      <div style={{
                        padding: '6px 10px 4px',
                        fontSize: 9, fontWeight: 700, textTransform: 'uppercase',
                        letterSpacing: '0.1em', color: '#6E6E73',
                        borderBottom: '1px solid #1E1E22',
                        background: '#0E0E10',
                      }}>Adaptive Routing</div>
                      {modelOptions.filter(m => m.group === 'routing').map((m) => {
                        const optIdx = modelOptions.findIndex(item => item.id === m.id);
                        return (
                          <ModelOption
                            key={m.id}
                            model={m}
                            isSelected={selectedModel === m.id}
                            isHighlighted={highlightedIndex === optIdx}
                            onSelect={() => { setSelectedModel(m.id); setShowModelDropdown(false); }}
                          />
                        );
                      })}
                      <div style={{
                        padding: '6px 10px 4px',
                        fontSize: 9, fontWeight: 700, textTransform: 'uppercase',
                        letterSpacing: '0.1em', color: '#6E6E73',
                        borderBottom: '1px solid #1E1E22',
                        borderTop: '1px solid #1E1E22',
                        marginTop: 2,
                        background: '#0E0E10',
                      }}>Manual Models</div>
                      {modelOptions.filter(m => m.group === 'manual').map((m) => {
                        const optIdx = modelOptions.findIndex(item => item.id === m.id);
                        return (
                          <ModelOption
                            key={m.id}
                            model={m}
                            isSelected={selectedModel === m.id}
                            isHighlighted={highlightedIndex === optIdx}
                            onSelect={() => { setSelectedModel(m.id); setShowModelDropdown(false); }}
                          />
                        );
                      })}
                    </div>
                  )}
                </div>

                {selectedModel === 'auto' && (
                  <div style={{
                    marginTop: 6, fontSize: 10, color: '#6E6E73', lineHeight: 1.4, padding: '2px 0',
                  }}>
                    ✦ Fast → Lightning · Code → Laguna · Deep → Ultra
                  </div>
                )}
              </div>
            </div>
          )}

          {/* Bottom sidebar actions */}
          <div
            style={{
              padding: '12px 8px',
              borderTop: '1px solid #26262A',
              display: 'flex',
              alignItems: 'center',
              justifyContent: isSidebarOpen ? 'space-between' : 'center',
            }}
          >
            {isSidebarOpen && (
              <span style={{ fontSize: 11, color: '#6E6E73', paddingLeft: 8 }}>V1.9 Desktop AI</span>
            )}
            <button
              onClick={() => setIsSidebarOpen(!isSidebarOpen)}
              style={{
                width: 32,
                height: 32,
                borderRadius: 6,
                background: 'transparent',
                border: 'none',
                color: '#A1A1AA',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                cursor: 'pointer',
                transition: 'background 120ms ease',
              }}
              title={isSidebarOpen ? 'Collapse sidebar' : 'Expand sidebar'}
            >
              {isSidebarOpen ? <ChevronLeft size={16} /> : <ChevronRight size={16} />}
            </button>
          </div>
        </aside>

        {/* 2. CENTER CONTENT AREA (max-width 760px centered) */}
        <main
          style={{
            flex: '1 1 320px',
            minWidth: 320,
            display: 'flex',
            flexDirection: 'column',
            background: '#0A0A0B',
            overflow: 'hidden',
          }}
        >
          {/* MODE: CHAT */}
          {mode === 'chat' && (
            <div style={{ display: 'flex', flexDirection: 'column', height: '100%' }}>
              {/* Message scroll container */}
              <div
                style={{
                  flex: 1,
                  overflowY: 'auto',
                  padding: '24px 20px',
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: 'center',
                }}
              >
                <div style={{ width: '100%', maxWidth: 760, display: 'flex', flexDirection: 'column', gap: 20 }}>
                  {/* FIRST-TIME UX / EMPTY STATE */}
                  {messages.length === 0 && (
                    <div
                      style={{
                        paddingTop: 36,
                        paddingBottom: 24,
                        display: 'flex',
                        flexDirection: 'column',
                        alignItems: 'center',
                        textAlign: 'center',
                      }}
                    >
                      <div
                        style={{
                          width: 48,
                          height: 48,
                          borderRadius: 12,
                          background: '#17171A',
                          border: '1px solid #26262A',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          fontSize: 24,
                          marginBottom: 16,
                        }}
                      >
                        🐾
                      </div>
                      <h1
                        style={{
                          fontSize: 22,
                          fontWeight: 600,
                          color: '#F4F4F5',
                          margin: 0,
                          letterSpacing: '-0.02em',
                        }}
                      >
                        Hi, I'm Johnny. What do you want me to do?
                      </h1>
                      <p
                        style={{
                          fontSize: 14,
                          color: '#A1A1AA',
                          marginTop: 8,
                          marginBottom: 28,
                          maxWidth: 480,
                          lineHeight: 1.5,
                        }}
                      >
                        Desktop companion running with real NVIDIA Nemotron Ultra 550B, ready to reason, code, and assist on your machine.
                      </p>

                      {/* 3 Clickable Example Prompts */}
                      <div style={{ display: 'flex', flexDirection: 'column', gap: 10, width: '100%', maxWidth: 540 }}>
                        {EXAMPLE_PROMPTS.map((ex, idx) => (
                          <button
                            key={idx}
                            onClick={() => handleExampleClick(ex.prompt)}
                            style={{
                              display: 'flex',
                              flexDirection: 'column',
                              alignItems: 'flex-start',
                              padding: '12px 16px',
                              background: '#17171A',
                              border: '1px solid #26262A',
                              borderRadius: 10,
                              cursor: 'pointer',
                              textAlign: 'left',
                              transition: 'all 120ms ease',
                            }}
                            onMouseEnter={(e) => {
                              e.currentTarget.style.borderColor = '#323238';
                              e.currentTarget.style.background = '#202024';
                            }}
                            onMouseLeave={(e) => {
                              e.currentTarget.style.borderColor = '#26262A';
                              e.currentTarget.style.background = '#17171A';
                            }}
                          >
                            <span style={{ fontSize: 13, fontWeight: 600, color: '#F4F4F5', marginBottom: 2 }}>
                              {ex.title}
                            </span>
                            <span style={{ fontSize: 12, color: '#A1A1AA' }}>{ex.subtitle}</span>
                          </button>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* MESSAGES LIST */}
                  {messages.map((msg) => {
                    const isUser = msg.sender === 'user';
                    return (
                      <div
                        key={msg.id}
                        style={{
                          display: 'flex',
                          flexDirection: 'column',
                          alignItems: isUser ? 'flex-end' : 'flex-start',
                          width: '100%',
                        }}
                      >
                        {/* Header for Johnny messages */}
                        {!isUser && (
                          <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 6 }}>
                            <span style={{ fontSize: 15, fontWeight: 600, color: '#F4F4F5' }}>Johnny</span>
                            <span
                              style={{
                                fontSize: 11,
                                fontWeight: 600,
                                textTransform: 'uppercase',
                                letterSpacing: '0.08em',
                                color: '#6E6E73',
                                padding: '1px 6px',
                                borderRadius: 4,
                                background: '#17171A',
                                border: '1px solid #26262A',
                              }}
                            >
                              {msg.modelUsed || 'Nemotron Ultra 550B'}
                            </span>
                          </div>
                        )}

                        {/* Content bubble */}
                        <div
                          style={{
                            maxWidth: isUser ? '85%' : '100%',
                            padding: isUser ? '12px 16px' : '6px 0',
                            borderRadius: 12,
                            background: isUser ? '#17171A' : 'transparent',
                            border: isUser ? '1px solid #26262A' : 'none',
                            color: '#F4F4F5',
                            fontSize: 15,
                            fontWeight: 400,
                            lineHeight: 1.55,
                            whiteSpace: 'pre-wrap',
                            wordBreak: 'break-word',
                          }}
                        >
                          {/* Streaming thinking state */}
                          {msg.isStreaming && !msg.text && (
                            <div style={{ display: 'flex', alignItems: 'center', gap: 8, color: '#A1A1AA', padding: '6px 0' }}>
                              <span
                                style={{
                                  width: 8,
                                  height: 8,
                                  borderRadius: '50%',
                                  background: '#FF9F0A',
                                  animation: 'j-pulse 1s infinite alternate',
                                }}
                              />
                              <span style={{ fontStyle: 'italic', fontSize: 14 }}>Johnny is thinking...</span>
                            </div>
                          )}

                          {/* Reasoning thought expansion if present */}
                          {msg.thought && (
                            <div
                              style={{
                                margin: '6px 0 10px',
                                padding: '8px 12px',
                                borderRadius: 8,
                                background: '#111113',
                                border: '1px solid #26262A',
                                fontSize: 13,
                                color: '#A1A1AA',
                                fontStyle: 'italic',
                              }}
                            >
                              <div style={{ fontSize: 11, fontWeight: 600, color: '#6E6E73', marginBottom: 4, textTransform: 'uppercase' }}>
                                Reasoning
                              </div>
                              {msg.thought}
                            </div>
                          )}

                          {/* Primary text output with interactive terminal & file actions */}
                          <ChatMessageRenderer
                            text={msg.text}
                            isAssistant={!isUser}
                            executeTool={executeTool}
                          />

                          {/* Tool Execution Cards (completed tools) */}
                          {!isUser && msg.toolExecutions && msg.toolExecutions.length > 0 && (
                            <div style={{ marginTop: 10, display: 'flex', flexDirection: 'column', gap: 8 }}>
                              {msg.toolExecutions.map((te, teIdx) => (
                                <ToolExecutionCard key={teIdx} execution={te} />
                              ))}
                            </div>
                          )}

                          {/* Pending Command Approval Cards */}
                          {!isUser && pendingCommands.filter(pc => pc.id.startsWith(msg.id)).map((pc) => (
                            <CommandApprovalCard
                              key={pc.id}
                              pending={pc}
                              onApprove={() => {
                                pc.resolveApprove();
                                setPendingCommands(prev => prev.filter(p => p.id !== pc.id));
                              }}
                              onDeny={() => {
                                pc.resolveDeny();
                                setPendingCommands(prev => prev.filter(p => p.id !== pc.id));
                              }}
                            />
                          ))}

                          {/* Blinking cursor during streaming */}
                          {msg.isStreaming && Boolean(msg.text) && (
                            <span
                              style={{
                                display: 'inline-block',
                                width: 2,
                                height: 14,
                                background: '#FFFFFF',
                                marginLeft: 4,
                                verticalAlign: 'middle',
                              }}
                            />
                          )}

                          {/* Error card if msg failed with Retry & Key Fix */}
                          {msg.error && (
                            <div
                              style={{
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'space-between',
                                flexWrap: 'wrap',
                                gap: 8,
                                padding: '10px 14px',
                                borderRadius: 8,
                                background: 'rgba(255, 69, 58, 0.08)',
                                border: '1px solid rgba(255, 69, 58, 0.3)',
                                color: '#FF453A',
                                fontSize: 12.5,
                                marginTop: 8,
                              }}
                            >
                              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                                <AlertCircle size={15} />
                                <span>{msg.text || 'Request failed. Check API key or network.'}</span>
                              </div>
                              <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                                {onOpenApiSetup && (msg.text?.includes('401') || msg.text?.toLowerCase().includes('key') || msg.text?.toLowerCase().includes('unauthorized')) && (
                                  <button
                                    onClick={onOpenApiSetup}
                                    style={{
                                      padding: '4px 10px',
                                      borderRadius: 6,
                                      background: '#17171A',
                                      border: '1px solid #26262A',
                                      color: '#F4F4F5',
                                      fontSize: 11,
                                      fontWeight: 600,
                                      cursor: 'pointer',
                                    }}
                                  >
                                    🔑 Update API Key
                                  </button>
                                )}
                                <button
                                  onClick={() => {
                                    if (msg.retryPayload) {
                                      onSendMessage(
                                        msg.retryPayload.text,
                                        msg.retryPayload.imagePath,
                                        msg.retryPayload.modelId ?? selectedModel
                                      );
                                      return;
                                    }
                                    const prevUser = [...messages].slice(0, messages.indexOf(msg)).reverse().find(m => m.sender === 'user');
                                    if (prevUser?.text) {
                                      onSendMessage(prevUser.text, undefined, selectedModel);
                                    }
                                  }}
                                  style={{
                                    padding: '4px 10px',
                                    borderRadius: 6,
                                    background: '#FF453A',
                                    color: '#FFFFFF',
                                    border: 'none',
                                    fontSize: 11,
                                    fontWeight: 600,
                                    cursor: 'pointer',
                                  }}
                                >
                                  ↻ Retry
                                </button>
                              </div>
                            </div>
                          )}
                        </div>

                        {/* Metadata row: timestamp + token usage + adaptive fusion */}
                        <div
                          style={{
                            display: 'flex',
                            alignItems: 'center',
                            flexWrap: 'wrap',
                            gap: 8,
                            marginTop: 4,
                            fontSize: 11,
                            color: '#6E6E73',
                          }}
                        >
                          <span>{msg.timestamp}</span>
                          {msg.tokens ? <span>· {msg.tokens} tokens</span> : null}
                          {msg.telemetry?.total_ms ? <span>· {msg.telemetry.total_ms}ms</span> : null}
                          {msg.telemetry?.adaptive_fusion && (
                            <span style={{
                              display: 'inline-flex',
                              alignItems: 'center',
                              gap: 4,
                              padding: '1px 6px',
                              borderRadius: 4,
                              background: 'rgba(48,209,88,0.08)',
                              border: '1px solid rgba(48,209,88,0.25)',
                              color: '#30D158',
                              fontSize: 10,
                              fontWeight: 600,
                            }}>
                              ⚡ {msg.telemetry.adaptive_fusion.tier} tier ({Math.round(msg.telemetry.adaptive_fusion.complexity * 100)}% complexity)
                              {msg.telemetry.adaptive_fusion.savings_pct > 0 && ` · ${msg.telemetry.adaptive_fusion.savings_pct}% cost saved`}
                            </span>
                          )}
                        </div>
                      </div>
                    );
                  })}
                  <div ref={messagesEndRef} />
                </div>
              </div>

              {/* CHAT INPUT AREA */}
              <div
                style={{
                  padding: '16px 20px 20px',
                  borderTop: '1px solid #26262A',
                  background: '#0A0A0B',
                  display: 'flex',
                  justifyContent: 'center',
                  flexShrink: 0,
                }}
              >
                <div style={{ width: '100%', maxWidth: 760, display: 'flex', flexDirection: 'column', gap: 8 }}>
                  {showImagePathInput && (
                    <div
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: 8,
                        padding: '6px 12px',
                        background: '#17171A',
                        border: '1px solid #26262A',
                        borderRadius: 8,
                      }}
                    >
                      <ImageIcon size={14} color="#A1A1AA" />
                      <input
                        type="text"
                        placeholder="Local image path (e.g. /home/user/screenshot.png)"
                        value={imagePath}
                        onChange={(e) => setImagePath(e.target.value)}
                        style={{
                          flex: 1,
                          background: 'transparent',
                          border: 'none',
                          outline: 'none',
                          color: '#F4F4F5',
                          fontSize: 13,
                        }}
                      />
                    </div>
                  )}

                  {/* Input box + actions */}
                  <div
                    style={{
                      display: 'flex',
                      alignItems: 'flex-end',
                      gap: 8,
                      padding: '8px 12px',
                      background: '#17171A',
                      border: '1px solid #26262A',
                      borderRadius: 12,
                    }}
                  >
                    <button
                      type="button"
                      onClick={() => setShowImagePathInput(!showImagePathInput)}
                      style={{
                        width: 32,
                        height: 32,
                        borderRadius: 6,
                        background: showImagePathInput ? '#202024' : 'transparent',
                        border: 'none',
                        color: showImagePathInput ? '#FFFFFF' : '#A1A1AA',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        cursor: 'pointer',
                        transition: 'all 120ms ease',
                      }}
                      title="Attach image path"
                    >
                      <ImageIcon size={16} />
                    </button>

                    <textarea
                      rows={1}
                      placeholder={isProcessing ? 'Johnny is thinking...' : 'Ask Johnny anything... (Enter to send, Shift+Enter for newline)'}
                      value={inputText}
                      onChange={(e) => setInputText(e.target.value)}
                      onKeyDown={handleKeyDown}
                      disabled={isProcessing}
                      style={{
                        flex: 1,
                        background: 'transparent',
                        border: 'none',
                        outline: 'none',
                        color: '#F4F4F5',
                        fontSize: 15,
                        fontFamily: "'Inter', sans-serif",
                        lineHeight: 1.55,
                        resize: 'none',
                        minHeight: 24,
                        maxHeight: 120,
                        padding: '4px 0',
                      }}
                    />

                    {isProcessing ? (
                      <button
                        type="button"
                        onClick={onStopGenerating}
                        style={{
                          height: 32,
                          padding: '0 12px',
                          borderRadius: 8,
                          background: '#FF9F0A',
                          color: '#0A0A0B',
                          border: 'none',
                          fontSize: 13,
                          fontWeight: 600,
                          display: 'flex',
                          alignItems: 'center',
                          gap: 6,
                          cursor: 'pointer',
                          transition: 'opacity 120ms ease',
                        }}
                        title="Stop Generating"
                      >
                        <Square size={12} fill="currentColor" />
                        <span>Stop</span>
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => handleSubmit()}
                        disabled={!inputText.trim() && !imagePath.trim()}
                        style={{
                          height: 32,
                          padding: '0 14px',
                          borderRadius: 8,
                          background: '#FFFFFF',
                          color: '#0A0A0B',
                          border: 'none',
                          fontSize: 13,
                          fontWeight: 600,
                          display: 'flex',
                          alignItems: 'center',
                          gap: 6,
                          cursor: !inputText.trim() && !imagePath.trim() ? 'not-allowed' : 'pointer',
                          opacity: !inputText.trim() && !imagePath.trim() ? 0.35 : 1,
                          transition: 'all 120ms ease',
                        }}
                        title="Send Message (Enter)"
                      >
                        <span>Send</span>
                        <CornerDownLeft size={13} />
                      </button>
                    )}
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* MODE: CODE — Phase 2 CodeFlowPanel (Reqs → DAG → Execute → Verify) & CodeReviewPanel */}
          {mode === 'code' && (
            <div style={{ flex: 1, overflowY: 'auto', padding: 20 }}>
              <div style={{ maxWidth: 760, margin: '0 auto', display: 'flex', flexDirection: 'column', gap: 16 }}>
                <WorkspaceSelector />
                <div style={{ display: 'flex', gap: 8, borderBottom: '1px solid #26262A', paddingBottom: 10 }}>
                  <button
                    onClick={() => setCodeSubTab('flow')}
                    style={{
                      padding: '6px 14px',
                      borderRadius: 8,
                      border: '1px solid',
                      borderColor: codeSubTab === 'flow' ? '#3B82F6' : '#26262A',
                      background: codeSubTab === 'flow' ? 'rgba(59,130,246,0.12)' : '#17171A',
                      color: codeSubTab === 'flow' ? '#60A5FA' : '#A1A1AA',
                      fontSize: 12,
                      fontWeight: 600,
                      cursor: 'pointer',
                    }}
                  >
                    ⚡ Autonomous DAG
                  </button>
                  <button
                    onClick={() => setCodeSubTab('review')}
                    style={{
                      padding: '6px 14px',
                      borderRadius: 8,
                      border: '1px solid',
                      borderColor: codeSubTab === 'review' ? '#3B82F6' : '#26262A',
                      background: codeSubTab === 'review' ? 'rgba(59,130,246,0.12)' : '#17171A',
                      color: codeSubTab === 'review' ? '#60A5FA' : '#A1A1AA',
                      fontSize: 12,
                      fontWeight: 600,
                      cursor: 'pointer',
                    }}
                  >
                    🔍 Code Review & Git
                  </button>
                  <button
                    onClick={() => setCodeSubTab('verify')}
                    style={{
                      padding: '6px 14px',
                      borderRadius: 8,
                      border: '1px solid',
                      borderColor: codeSubTab === 'verify' ? '#3B82F6' : '#26262A',
                      background: codeSubTab === 'verify' ? 'rgba(59,130,246,0.12)' : '#17171A',
                      color: codeSubTab === 'verify' ? '#60A5FA' : '#A1A1AA',
                      fontSize: 12,
                      fontWeight: 600,
                      cursor: 'pointer',
                    }}
                  >
                    ✅ Verify & Lint
                  </button>
                </div>
                {codeSubTab === 'flow' ? (
                  <CodeFlowPanel
                    requirementState={requirementState ?? null}
                    fetchRequirementState={fetchRequirementState ?? (async () => {})}
                    compileRequirements={compileRequirements ?? (async () => {})}
                    lockRequirements={lockRequirements ?? (async () => {})}
                    resetRequirements={resetRequirements ?? (async () => {})}
                    tasksList={tasksList ?? []}
                    activeTask={activeTask ?? null}
                    fetchTasks={fetchTasks ?? (async () => {})}
                    createTask={createTask ?? (async () => null)}
                    executeTask={executeTask ?? (async () => null)}
                    verificationReport={verificationReport ?? null}
                    runVerification={runVerification ?? (async () => null)}
                  />
                ) : codeSubTab === 'review' ? (
                  <CodeReviewPanel />
                ) : (
                  <VerificationPanel
                    verificationReport={verificationReport ?? null}
                    runVerification={runVerification ?? (async () => null)}
                  />
                )}
              </div>
            </div>
          )}

          {/* MODE: AGENTS (Multi-Agent Panel) */}
          {mode === 'agents' && (
            <div style={{ flex: 1, overflowY: 'auto', padding: 20 }}>
              <div style={{ maxWidth: 760, margin: '0 auto', height: '100%' }}>
                <MultiAgentPanel />
              </div>
            </div>
          )}

          {/* MODE: TOOLS (Sandbox Tools Panel) */}
          {mode === 'tools' && (
            <div style={{ flex: 1, overflowY: 'auto', padding: 20 }}>
              <div style={{ maxWidth: 760, margin: '0 auto', height: '100%' }}>
                <ToolsPanel
                  toolsList={toolsList ?? []}
                  fetchTools={fetchTools ?? (async () => {})}
                  executeTool={
                    executeTool ??
                    (async (toolName: string) => ({
                      tool_name: toolName,
                      security_level: 0,
                      success: false,
                      latency_ms: 0,
                    }))
                  }
                  lastToolResult={lastToolResult ?? null}
                />
              </div>
            </div>
          )}

          {/* MODE: BROWSER (Web Agent Panel) */}
          {mode === 'browser' && (
            <div style={{ flex: 1, overflowY: 'auto', padding: 20 }}>
              <div style={{ maxWidth: 760, margin: '0 auto', height: '100%' }}>
                <BrowserPanel
                  browserStatus={browserStatus ?? null}
                  fetchBrowserStatus={fetchBrowserStatus ?? (async () => ({}))}
                  navigateBrowser={navigateBrowser ?? (async () => ({}))}
                  executeBrowserAction={executeBrowserAction ?? (async () => ({}))}
                />
              </div>
            </div>
          )}

          {/* MODE: SYSTEM (Diagnostics, Screen, Memory) */}
          {mode === 'system' && (
            <div style={{ flex: 1, overflowY: 'auto', padding: 20 }}>
              <div style={{ maxWidth: 760, margin: '0 auto', display: 'flex', flexDirection: 'column', gap: 16 }}>
                <div style={{ fontSize: 16, fontWeight: 600, color: '#F4F4F5' }}>System Intelligence & Memory</div>
                {/* Companion UI Switcher */}
                <div
                  style={{
                    background: '#17171A',
                    border: '1px solid #26262A',
                    borderRadius: 12,
                    padding: 16,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: 12,
                  }}
                >
                  <div>
                    <div style={{ fontSize: 13, fontWeight: 600, color: '#F4F4F5' }}>
                      🤖 Desktop Companion UI ({currentPet === 'juno' ? 'Juno Core Orb' : 'SpongeBob'})
                    </div>
                    <div style={{ fontSize: 11, color: '#A1A1AA', marginTop: 2 }}>
                      Switch floating companion avatar inside the radial Skill Wheel
                    </div>
                  </div>
                  <button
                    onClick={() => setPet(currentPet === 'juno' ? 'spongebob' : 'juno')}
                    style={{
                      padding: '7px 14px',
                      borderRadius: 8,
                      background: '#26262A',
                      color: '#F4F4F5',
                      border: '1px solid #3A3A42',
                      fontSize: 12,
                      fontWeight: 600,
                      cursor: 'pointer',
                      flexShrink: 0,
                    }}
                  >
                    Switch to {currentPet === 'juno' ? 'SpongeBob' : 'Juno'}
                  </button>
                </div>
                {/* Encrypted API Credentials Card */}
                <div
                  style={{
                    background: '#17171A',
                    border: '1px solid #26262A',
                    borderRadius: 12,
                    padding: 16,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: 12,
                  }}
                >
                  <div>
                    <div style={{ fontSize: 13, fontWeight: 600, color: '#F4F4F5' }}>
                      🔐 Encrypted API Vault ({providerName})
                    </div>
                    <div style={{ fontSize: 11, color: '#A1A1AA', marginTop: 2 }}>
                      {modelOptions.length} models active · PBKDF2-HMAC-SHA256 local encryption (mode 0600)
                    </div>
                  </div>
                  {onOpenApiSetup && (
                    <button
                      onClick={onOpenApiSetup}
                      style={{
                        padding: '7px 14px',
                        borderRadius: 8,
                        background: '#FFFFFF',
                        color: '#0A0A0B',
                        border: 'none',
                        fontSize: 12,
                        fontWeight: 600,
                        cursor: 'pointer',
                        flexShrink: 0,
                      }}
                    >
                      Configure / Rotate Key
                    </button>
                  )}
                </div>
                <WorkspaceSelector />
                <CodeReviewPanel />
                <MemoryPanel
                  memoryItems={memoryItems ?? []}
                  queryMemory={queryMemory ?? (async () => [])}
                  recordMemory={recordMemory ?? (async () => false)}
                  clearMemoryTier={clearMemoryTier ?? (async () => false)}
                />
                <ScreenIntelligencePanel
                  screenState={screenState ?? null}
                  fetchScreenState={fetchScreenState ?? (async () => {})}
                  setScreenMode={setScreenMode ?? (async () => {})}
                  triggerScreenCapture={triggerScreenCapture ?? (async () => {})}
                  toggleScreenPause={toggleScreenPause ?? (async () => {})}
                />
              </div>
            </div>
          )}
        </main>

        {/* 3. RIGHT COLLAPSIBLE PANEL (320px, shrinks when console is narrow) */}
        {isRightPanelOpen && (
          <aside
            style={{
              flex: '0 1 320px',
              minWidth: 0,
              background: '#111113',
              borderLeft: '1px solid #26262A',
              display: 'flex',
              flexDirection: 'column',
              overflowY: 'auto',
              padding: 16,
              gap: 16,
            }}
          >
            {/* Header with collapse */}
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
              <span style={{ fontSize: 11, fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.08em', color: '#6E6E73' }}>
                Context & Telemetry
              </span>
              <button
                onClick={() => setIsRightPanelOpen(false)}
                style={{
                  width: 24,
                  height: 24,
                  borderRadius: 4,
                  background: 'transparent',
                  border: 'none',
                  color: '#6E6E73',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  cursor: 'pointer',
                }}
                title="Collapse Panel"
              >
                <X size={13} />
              </button>
            </div>

            {/* Token Budget Card */}
            <div
              style={{
                padding: '12px 14px',
                borderRadius: 10,
                background: '#17171A',
                border: '1px solid #26262A',
                display: 'flex',
                flexDirection: 'column',
                gap: 8,
              }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline' }}>
                <span style={{ fontSize: 13, fontWeight: 600, color: '#F4F4F5' }}>Daily Token Usage</span>
                <span style={{ fontSize: 11, color: '#30D158', fontWeight: 600 }}>{tokenPercentage}%</span>
              </div>
              <div style={{ fontSize: 12, color: '#A1A1AA' }}>
                Today: <strong style={{ color: '#F4F4F5' }}>{todayTokens.toLocaleString()}</strong> / 100k
              </div>
              {/* Progress bar */}
              <div style={{ width: '100%', height: 6, borderRadius: 3, background: '#26262A', overflow: 'hidden' }}>
                <div
                  style={{
                    width: `${Math.max(2, tokenPercentage)}%`,
                    height: '100%',
                    background: '#30D158',
                    borderRadius: 3,
                    transition: 'width 240ms ease',
                  }}
                />
              </div>
            </div>

            {/* Model Card */}
            <div
              style={{
                padding: '12px 14px',
                borderRadius: 10,
                background: '#17171A',
                border: '1px solid #26262A',
                display: 'flex',
                flexDirection: 'column',
                gap: 8,
              }}
            >
              <div style={{ fontSize: 11, fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.08em', color: '#6E6E73' }}>
                {isProcessing ? 'Model (Next Turn)' : 'Active Model'}
              </div>
              <div style={{ fontSize: 13, fontWeight: 600, color: '#F4F4F5' }}>
                {modelOptions.find(m => m.id === selectedModel)?.fullLabel ?? selectedModel}
              </div>
              <div style={{ fontSize: 11, color: '#A1A1AA', fontFamily: 'monospace' }}>
                {selectedModel === 'auto' ? (telemetry?.adaptive_fusion?.model_label || 'Adaptive Fusion Router') : selectedModel}
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginTop: 4 }}>
                <span
                  style={{
                    width: 6,
                    height: 6,
                    borderRadius: '50%',
                    background: isProcessing ? '#FF9F0A' : '#30D158',
                  }}
                />
                <span style={{ fontSize: 12, color: isProcessing ? '#FF9F0A' : '#30D158' }}>
                  {isProcessing ? 'Thinking & Streaming...' : 'Ready'}
                </span>
              </div>
            </div>

            {/* Adaptive Fusion Optimization Card */}
            {telemetry?.adaptive_fusion && (
              <div
                style={{
                  padding: '12px 14px',
                  borderRadius: 10,
                  background: '#17171A',
                  border: '1px solid rgba(48,209,88,0.25)',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 8,
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                  <div style={{ fontSize: 11, fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.08em', color: '#30D158' }}>
                    ⚡ Juno Mix (Adaptive Router)
                  </div>
                  <span style={{ fontSize: 10, fontWeight: 700, color: '#30D158', background: 'rgba(48,209,88,0.12)', padding: '1px 6px', borderRadius: 4 }}>
                    {telemetry.adaptive_fusion.savings_pct}% saved
                  </span>
                </div>
                <div style={{ fontSize: 12, color: '#F4F4F5' }}>
                  Tier: <strong style={{ color: '#30D158' }}>{telemetry.adaptive_fusion.tier}</strong> · Complexity: <span style={{ fontFamily: 'monospace' }}>{Math.round(telemetry.adaptive_fusion.complexity * 100)}%</span>
                </div>
                <div style={{ fontSize: 11, color: '#A1A1AA', lineHeight: 1.4 }}>
                  {telemetry.adaptive_fusion.reason}
                </div>
              </div>
            )}

            {/* Telemetry Breakdown */}
            <div
              style={{
                padding: '12px 14px',
                borderRadius: 10,
                background: '#17171A',
                border: '1px solid #26262A',
                display: 'flex',
                flexDirection: 'column',
                gap: 8,
              }}
            >
              <div style={{ fontSize: 11, fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.08em', color: '#6E6E73' }}>
                Latency Breakdown
              </div>
              {[
                { label: 'Model Router', value: telemetry ? `${telemetry.routing_ms}ms` : '—' },
                { label: 'Model Generation', value: telemetry ? `${telemetry.model_ms}ms` : '—' },
                { label: 'Total Turn Latency', value: telemetry ? `${telemetry.total_ms}ms` : '—' },
              ].map((row, idx) => (
                <div
                  key={idx}
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    fontSize: 12,
                    color: '#A1A1AA',
                  }}
                >
                  <span>{row.label}</span>
                  <span style={{ color: '#F4F4F5', fontFamily: 'monospace' }}>{row.value}</span>
                </div>
              ))}
            </div>

            {/* System Info */}
            <div
              style={{
                padding: '12px 14px',
                borderRadius: 10,
                background: '#17171A',
                border: '1px solid #26262A',
                display: 'flex',
                flexDirection: 'column',
                gap: 6,
                fontSize: 11,
                color: '#6E6E73',
              }}
            >
              <div style={{ color: '#A1A1AA', fontWeight: 600 }}>Backend Service</div>
              <div>Endpoint: http://127.0.0.1:8000</div>
              <div>Stack: Python 3.14 + FastAPI + Tauri 2</div>
            </div>
          </aside>
        )}

        {/* Collapsed right panel trigger */}
        {!isRightPanelOpen && (
          <button
            onClick={() => setIsRightPanelOpen(true)}
            style={{
              position: 'absolute',
              right: 12,
              top: 60,
              width: 32,
              height: 32,
              borderRadius: 8,
              background: '#17171A',
              border: '1px solid #26262A',
              color: '#A1A1AA',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              cursor: 'pointer',
              zIndex: 10,
            }}
            title="Expand Context & Telemetry Panel"
          >
            <Activity size={16} />
          </button>
        )}
      </div>
    </div>
  );
};
