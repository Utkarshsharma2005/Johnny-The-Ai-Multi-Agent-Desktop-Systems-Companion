/**
 * App.tsx — Root component for Johnny Desktop AI Companion.
 *
 * Architecture:
 *  - SkillWheel renders the concentric glassmorphic Juno orb + radial wheel.
 *  - ChatConsole is the resizable 3-panel console (Chat, Code, Agents, Tools, Browser, System).
 *  - useJunoStore + useAgentState keep Juno's state and appMode synchronized with backend activity.
 */

import React, { useState, useCallback, useMemo, useEffect } from 'react';
import { SkillWheel, type ConsoleRoute } from './components/SkillWheel';
import { ChatConsole } from './components/ChatConsole';
import { PermissionModal } from './components/PermissionModal';
import { ApiKeySetupModal } from './components/ApiKeySetupModal';
import { useJohnnyApi } from './hooks/useJohnnyApi';
import { useAgentState } from './hooks/useAgentState';
import { useJunoStore, type JunoState } from './store/junoStore';

function setIgnoreCursorEvents(ignore: boolean) {
  const w = window as any;
  const invoke = w.__TAURI__?.core?.invoke || w.__TAURI_INTERNALS__?.invoke;
  if (typeof invoke === 'function') {
    invoke('set_ignore_cursor_events', { ignore }).catch(() => {});
  }
}

function setWindowBounds(width: number, height: number, margin: number = 28, keepCenter: boolean = true) {
  const w = window as any;
  const invoke = w.__TAURI__?.core?.invoke || w.__TAURI_INTERNALS__?.invoke;
  if (typeof invoke === 'function') {
    invoke('set_window_bounds', { width, height, margin, keepCenter }).catch(() => {});
  }
}

function startWindowDrag() {
  const w = window as any;
  const invoke = w.__TAURI__?.core?.invoke || w.__TAURI_INTERNALS__?.invoke;
  if (typeof invoke === 'function') {
    invoke('start_dragging').catch(() => {});
  }
}

export function App() {
  const [isConsoleOpen, setIsConsoleOpen] = useState(false);
  const [isWheelOpen, setIsWheelOpen] = useState(false);
  const [activeTab, setActiveTab] = useState<string>('chat');
  const [showApiSetup, setShowApiSetup] = useState(false);

  const [activeBranch, setActiveBranch] = useState<string>('main');
  const [interruptedTasksCount, setInterruptedTasksCount] = useState<number>(0);
  const [pendingApproval, setPendingApproval] = useState<boolean>(false);

  const junoState = useJunoStore((s) => s.junoState);
  const currentPet = useJunoStore((s) => s.currentPet);
  const setJunoState = useJunoStore((s) => s.setJunoState);
  const setPet = useJunoStore((s) => s.setPet);
  const setAppMode = useJunoStore((s) => s.setAppMode);

  useAgentState();

  const api = useJohnnyApi();

  useEffect(() => {
    fetch('http://127.0.0.1:8000/api/v1/credentials/status')
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (data?.needs_setup) {
          setShowApiSetup(true);
        }
      })
      .catch(() => {});
  }, []);

  /* ── Real workspace branch, interrupted tasks & pending approvals ── */
  const refreshWheelMeta = useCallback(() => {
    fetch('http://127.0.0.1:8000/api/v1/workspace/current')
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (d?.branch) setActiveBranch(d.branch);
      })
      .catch(() => {});

    fetch('http://127.0.0.1:8000/api/v1/persistence/interrupted')
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (Array.isArray(d)) setInterruptedTasksCount(d.length);
      })
      .catch(() => {});

    fetch('http://127.0.0.1:8000/api/v1/agent-bus/permissions')
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        const list = Array.isArray(d) ? d : d?.pending;
        if (Array.isArray(list)) setPendingApproval(list.length > 0);
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    refreshWheelMeta();
    window.addEventListener('johnny:workspace-changed', refreshWheelMeta);
    return () => window.removeEventListener('johnny:workspace-changed', refreshWheelMeta);
  }, [refreshWheelMeta, api.tasksList.length]);

  /* ── Derive JunoState + Task Severity from real backend activity ── */
  const taskSeverity: 'low' | 'medium' | 'high' | 'critical' = useMemo(() => {
    const complexity = api.latestTelemetry?.adaptive_fusion?.complexity ?? 0;
    const tier = api.latestTelemetry?.adaptive_fusion?.tier;
    if (
      api.activeTask?.status === 'FAILED' ||
      pendingApproval ||
      (api.activeTask?.recovery_attempts ?? 0) > 0
    ) {
      return 'critical';
    }
    if (
      complexity >= 0.7 ||
      tier === 'DEEP_REASONING' ||
      api.activeTask?.status === 'RECOVERING' ||
      interruptedTasksCount > 0 ||
      Boolean(api.browserStatus?.is_connected && api.browserStatus?.active_url)
    ) {
      return 'high';
    }
    if (
      api.isProcessing ||
      api.activeTask?.status === 'PLANNING' ||
      api.activeTask?.status === 'EXECUTION' ||
      api.activeTask?.status === 'VERIFYING' ||
      complexity >= 0.35
    ) {
      return 'medium';
    }
    return 'low';
  }, [api.isProcessing, api.activeTask, api.latestTelemetry, api.browserStatus, pendingApproval, interruptedTasksCount]);

  const derivedJunoState: JunoState = useMemo(() => {
    if (api.activeTask?.status === 'FAILED') return 'ERROR';
    if (api.activeTask?.status === 'RECOVERING') return 'DIZZY';
    if (api.isProcessing) return 'THINKING';
    if (
      api.activeTask?.status === 'EXECUTION' ||
      api.activeTask?.status === 'PLANNING' ||
      api.activeTask?.status === 'VERIFYING'
    ) {
      return 'WORKING';
    }
    if (pendingApproval) return 'CURIOUS';
    if (api.activeTask?.status === 'COMPLETED') return 'SUCCESS';
    return 'IDLE';
  }, [api.isProcessing, api.activeTask, pendingApproval]);

  useEffect(() => {
    setJunoState(derivedJunoState);
    window.dispatchEvent(new CustomEvent('agent_state_changed', { detail: { state: derivedJunoState } }));
  }, [derivedJunoState, setJunoState]);

  /* ── Sync appMode + tight OS window bounds so background apps stay usable ── */
  useEffect(() => {
    setIgnoreCursorEvents(false);
    if (isConsoleOpen || showApiSetup) {
      setAppMode('CONSOLE_OPEN');
      setWindowBounds(1220, 820, 24, false);
    } else if (isWheelOpen) {
      setAppMode('WHEEL_OPEN');
      setWindowBounds(360, 360, 28, true);
    } else {
      setAppMode('PET_IDLE');
      setWindowBounds(110, 110, 28, true);
    }
  }, [isConsoleOpen, isWheelOpen, showApiSetup, setAppMode]);

  /* ── Live task progress (0-100) from active DAG steps ─────────── */
  const taskProgress = useMemo(() => {
    const steps = api.activeTask?.steps;
    if (!steps || steps.length === 0) return api.isProcessing ? 35 : 0;
    const done = steps.filter((s) => s.status === 'COMPLETED').length;
    return Math.round((done / steps.length) * 100);
  }, [api.activeTask, api.isProcessing]);

  /* ── Console open / close ─────────────────────────────────────── */
  const openConsole = useCallback((tab?: string) => {
    setIsWheelOpen(false);
    if (tab) setActiveTab(tab);
    setIsConsoleOpen(true);
  }, []);

  const closeConsole = useCallback(() => {
    setIsConsoleOpen(false);
  }, []);

  /* ── Wheel toggle (focuses console instead if console is open) ── */
  const handleToggleWheel = useCallback(() => {
    if (isConsoleOpen) {
      const consoleEl = document.getElementById('chat-console');
      if (consoleEl) {
        consoleEl.style.zIndex = '100';
        consoleEl.focus();
        consoleEl.classList.add('console-flash');
        setTimeout(() => consoleEl.classList.remove('console-flash'), 500);
      }
      return;
    }
    setIsWheelOpen((prev) => !prev);
  }, [isConsoleOpen]);

  /* ── Global Ctrl+Space shortcut ───────────────────────────────── */
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.ctrlKey && e.code === 'Space') {
        if (e.repeat) return;
        e.preventDefault();
        handleToggleWheel();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handleToggleWheel]);

  /* ── Listen for custom open-console-tab events ────────────────── */
  useEffect(() => {
    const handler = (e: Event) => {
      const detail = (e as CustomEvent)?.detail;
      if (detail?.tab) openConsole(detail.tab);
    };
    window.addEventListener('open-console-tab', handler);
    return () => window.removeEventListener('open-console-tab', handler);
  }, [openConsole]);

  const handleNavigate = useCallback(
    (route: ConsoleRoute) => {
      openConsole(route);
    },
    [openConsole]
  );

  const handleTriggerAction = useCallback(
    async (actionId: string) => {
      setIsWheelOpen(false);
      switch (actionId) {
        case 'screen:advise':
          try {
            await fetch('http://127.0.0.1:8000/api/v1/screen/advise', { method: 'POST' });
          } catch {}
          openConsole('screen');
          break;
        case 'screen:capture':
          await api.triggerScreenCapture(true, 'Manual vision trigger from Juno Skill Wheel');
          break;
        case 'workspace:switch':
          openConsole('code');
          break;
        case 'persistence:resume':
          try {
            const res = await fetch('http://127.0.0.1:8000/api/v1/persistence/interrupted');
            if (res.ok) {
              const list = await res.json();
              if (Array.isArray(list) && list.length > 0 && list[0]?.id) {
                await fetch(`http://127.0.0.1:8000/api/v1/persistence/resume/${list[0].id}`, {
                  method: 'POST',
                });
                await api.fetchTasks();
                refreshWheelMeta();
              }
            }
          } catch {}
          openConsole('code');
          break;
        case 'vault:open':
          setShowApiSetup(true);
          break;
        case 'system:gc':
          try {
            await fetch('http://127.0.0.1:8000/api/v1/system/gc', { method: 'POST' });
          } catch {}
          openConsole('system');
          break;
        case 'pet:toggle':
          setPet(currentPet === 'juno' ? 'spongebob' : 'juno');
          break;
        default:
          openConsole('chat');
      }
    },
    [api, currentPet, openConsole, refreshWheelMeta, setPet]
  );

  return (
    <>
      {/* ── Juno Concentric Glass Skill Wheel (hidden while console is open) ── */}
      {!isConsoleOpen && (
        <SkillWheel
          isOpen={isWheelOpen}
          junoState={junoState}
          currentPet={currentPet}
          activeBranch={activeBranch}
          interruptedTasksCount={interruptedTasksCount}
          pendingApproval={pendingApproval}
          taskProgress={taskProgress}
          taskSeverity={taskSeverity}
          onToggleWheel={handleToggleWheel}
          onNavigate={handleNavigate}
          onTriggerAction={handleTriggerAction}
          onStartDrag={startWindowDrag}
        />
      )}

      {/* ── Console panel (slide-in from right, glass design) ──────── */}
      <div
        className={`console-panel${isConsoleOpen ? '' : ' is-hidden'}`}
        style={{
          width: 'auto',
          height: 'auto',
          maxHeight: 'none',
          background: 'transparent',
          border: 'none',
          boxShadow: 'none',
        }}
        role="complementary"
        aria-label="Johnny Console"
      >
        <ChatConsole
          messages={api.messages}
          onSendMessage={api.sendMessage}
          isProcessing={api.isProcessing}
          telemetry={api.latestTelemetry}
          todayTokens={api.todayTokens}
          screenState={api.screenState}
          fetchScreenState={api.fetchScreenState}
          setScreenMode={api.setScreenMode}
          triggerScreenCapture={api.triggerScreenCapture}
          toggleScreenPause={api.toggleScreenPause}
          requirementState={api.requirementState}
          fetchRequirementState={api.fetchRequirementState}
          compileRequirements={api.compileRequirements}
          lockRequirements={api.lockRequirements}
          resetRequirements={api.resetRequirements}
          toolsList={api.toolsList}
          fetchTools={api.fetchTools}
          executeTool={api.executeTool}
          lastToolResult={api.lastToolResult}
          verificationReport={api.verificationReport}
          runVerification={api.runVerification}
          tasksList={api.tasksList}
          activeTask={api.activeTask}
          fetchTasks={api.fetchTasks}
          createTask={api.createTask}
          executeTask={api.executeTask}
          browserStatus={api.browserStatus}
          fetchBrowserStatus={api.fetchBrowserStatus}
          navigateBrowser={api.navigateBrowser}
          executeBrowserAction={api.executeBrowserAction}
          memoryItems={api.memoryItems}
          queryMemory={api.queryMemory}
          recordMemory={api.recordMemory}
          clearMemoryTier={api.clearMemoryTier}
          onStopGenerating={api.stopGenerating}
          onClose={closeConsole}
          defaultTab={activeTab}
          character={currentPet}
          onSelectCharacter={(char) => setPet(char === 'spongebob' ? 'spongebob' : 'juno')}
          onOpenApiSetup={() => setShowApiSetup(true)}
        />
      </div>

      {/* ── Permission Modal (always-on, appears when agent needs approval) ── */}
      <PermissionModal />

      {/* ── First-run / Credential Vault Setup Modal ── */}
      <ApiKeySetupModal
        isOpen={showApiSetup}
        onConfigured={(models) => {
          setShowApiSetup(false);
          window.dispatchEvent(new CustomEvent('johnny:models-updated', { detail: models }));
        }}
        onSkip={() => setShowApiSetup(false)}
      />
    </>
  );
}

export default App;
