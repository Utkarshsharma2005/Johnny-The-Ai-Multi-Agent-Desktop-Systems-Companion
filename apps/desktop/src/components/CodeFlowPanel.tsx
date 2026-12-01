import React, { useState, useEffect } from 'react';
import {
  CheckCircle2,
  AlertCircle,
  Play,
  RotateCcw,
  Terminal,
  ShieldCheck,
  GitBranch,
  Layers,
  Sparkles,
  ChevronDown,
  ChevronRight,
  Clock,
  ListTodo,
  FileCode,
  FolderTree
} from 'lucide-react';
import {
  RequirementState,
  TaskState,
  VerificationReport
} from '../hooks/useJohnnyApi';

interface CodeFlowPanelProps {
  requirementState: RequirementState | null;
  fetchRequirementState: () => Promise<void>;
  compileRequirements: (goal: string) => Promise<void>;
  lockRequirements: (answers: Record<string, string>) => Promise<void>;
  resetRequirements: () => Promise<void>;
  tasksList: TaskState[];
  activeTask: TaskState | null;
  fetchTasks: () => Promise<void>;
  createTask: (goal: string, locked?: Record<string, any>) => Promise<TaskState | null>;
  executeTask: (taskId: string) => Promise<TaskState | null>;
  verificationReport: VerificationReport | null;
  runVerification: (checks?: string[]) => Promise<VerificationReport | null>;
}

export const CodeFlowPanel: React.FC<CodeFlowPanelProps> = ({
  requirementState,
  fetchRequirementState,
  compileRequirements,
  lockRequirements,
  resetRequirements,
  tasksList,
  activeTask,
  fetchTasks,
  createTask,
  executeTask,
  verificationReport,
  runVerification,
}) => {
  const [goalInput, setGoalInput] = useState('');
  const [selectedAnswers, setSelectedAnswers] = useState<Record<string, string>>({});
  const [isRunningFlow, setIsRunningFlow] = useState(false);
  const [executingTask, setExecutingTask] = useState(false);
  const [expandedStepIndex, setExpandedStepIndex] = useState<number | null>(null);
  const [showLogs, setShowLogs] = useState(false);

  useEffect(() => {
    fetchRequirementState();
    fetchTasks();
  }, [fetchRequirementState, fetchTasks]);

  const lastCompiledGoalRef = React.useRef<string>('');
  useEffect(() => {
    if (requirementState?.questions) {
      const defaults: Record<string, string> = {};
      requirementState.questions.forEach((q) => {
        defaults[q.id] = q.default_option;
      });
      const isNewGoal = requirementState.goal !== lastCompiledGoalRef.current;
      lastCompiledGoalRef.current = requirementState.goal || '';
      setSelectedAnswers((prev) => {
        if (isNewGoal) return defaults;
        const merged: Record<string, string> = { ...defaults };
        for (const q of requirementState.questions) {
          if (prev[q.id] && (!q.options || q.options.includes(prev[q.id]))) {
            merged[q.id] = prev[q.id];
          }
        }
        return merged;
      });
    }
  }, [requirementState]);

  // Step 1: Compile requirements from goal prompt
  const handleStartFlow = async (customGoal?: string) => {
    const targetGoal = (customGoal || goalInput).trim();
    if (!targetGoal) return;
    setIsRunningFlow(true);
    try {
      await compileRequirements(targetGoal);
      // Fetch latest state to see if it auto-locked (e.g. for direct verification or engineering tasks)
      const res = await fetch(`http://127.0.0.1:8000/api/v1/requirements/state`);
      if (res.ok) {
        const state = await res.json();
        if (state.status === 'LOCKED' || !state.questions || state.questions.length === 0) {
          const created = await createTask(targetGoal, state.known_requirements || {});
          if (created) {
            await executeTask(created.id);
            await runVerification(['LINT', 'HEALTH_CHECK']);
            await fetchTasks();
          }
        }
      }
    } catch (e) {
      console.error('Failed to start flow:', e);
    } finally {
      setIsRunningFlow(false);
    }
  };

  // Step 2: Lock requirements and immediately build DAG + execute
  const handleLockAndExecute = async () => {
    setIsRunningFlow(true);
    try {
      await lockRequirements(selectedAnswers);
      const lockedData = { ...requirementState?.known_requirements, ...selectedAnswers };
      const created = await createTask(requirementState?.goal || goalInput, lockedData);
      if (created) {
        await executeTask(created.id);
        await runVerification(['LINT', 'HEALTH_CHECK']);
        await fetchTasks();
      }
    } finally {
      setIsRunningFlow(false);
    }
  };

  // One-click full autonomous execution ("Build auth")
  const handleOneClickBuild = async (goal: string) => {
    setGoalInput(goal);
    setIsRunningFlow(true);
    try {
      await compileRequirements(goal);
      const defaults: Record<string, string> = {};
      if (goal.toLowerCase().includes('auth')) {
        defaults['auth_method'] = 'JWT Bearer Tokens';
      }
      await lockRequirements(defaults);
      const created = await createTask(goal, defaults);
      if (created) {
        await executeTask(created.id);
        await runVerification(['LINT', 'HEALTH_CHECK']);
        await fetchTasks();
      }
    } finally {
      setIsRunningFlow(false);
    }
  };

  const handleReset = async () => {
    await resetRequirements();
    setGoalInput('');
    setSelectedAnswers({});
    setExpandedStepIndex(null);
  };

  const currentTask = activeTask || (tasksList.length > 0 ? tasksList[tasksList.length - 1] : null);
  const currentVerification = currentTask?.verification_report || null;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 16, width: '100%', color: '#F4F4F5' }}>
      {/* ── Top Bar: Goal Input & Quick Action Pills ── */}
      <div
        style={{
          background: '#17171A',
          border: '1px solid #26262A',
          borderRadius: 12,
          padding: 16,
          display: 'flex',
          flexDirection: 'column',
          gap: 12,
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <FileCode size={18} color="#FFFFFF" />
            <span style={{ fontSize: 14, fontWeight: 600, letterSpacing: '-0.01em' }}>
              Autonomous Code & Verification Flow
            </span>
          </div>
          {(requirementState?.status !== 'UNCOMPILED' || currentTask) && (
            <button
              onClick={handleReset}
              disabled={isRunningFlow || executingTask}
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: 6,
                padding: '4px 10px',
                borderRadius: 6,
                background: 'transparent',
                border: '1px solid #26262A',
                color: '#A1A1AA',
                fontSize: 12,
                cursor: isRunningFlow || executingTask ? 'not-allowed' : 'pointer',
                opacity: isRunningFlow || executingTask ? 0.5 : 1,
              }}
              title="Reset Code Flow"
            >
              <RotateCcw size={12} />
              <span>Reset</span>
            </button>
          )}
        </div>

        {/* Input box */}
        <div style={{ display: 'flex', gap: 8 }}>
          <input
            type="text"
            placeholder="What do you want to build or verify? (e.g. Build auth, Run test suite)..."
            value={goalInput}
            onChange={(e) => setGoalInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') handleStartFlow();
            }}
            disabled={isRunningFlow}
            style={{
              flex: 1,
              height: 36,
              background: '#0A0A0B',
              border: '1px solid #26262A',
              borderRadius: 8,
              padding: '0 12px',
              color: '#F4F4F5',
              fontSize: 13,
              outline: 'none',
              fontFamily: 'inherit',
            }}
          />
          <button
            onClick={() => handleStartFlow()}
            disabled={isRunningFlow || !goalInput.trim()}
            style={{
              height: 36,
              padding: '0 16px',
              borderRadius: 8,
              background: '#FFFFFF',
              color: '#0A0A0B',
              border: 'none',
              fontSize: 13,
              fontWeight: 600,
              display: 'flex',
              alignItems: 'center',
              gap: 6,
              cursor: isRunningFlow || !goalInput.trim() ? 'not-allowed' : 'pointer',
              opacity: isRunningFlow || !goalInput.trim() ? 0.4 : 1,
              transition: 'all 120ms ease',
            }}
          >
            <Play size={13} fill="#0A0A0B" />
            <span>{isRunningFlow ? 'Compiling...' : 'Compile DAG'}</span>
          </button>
        </div>

        {/* Quick Suggestion Pills */}
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
          <span style={{ fontSize: 11, fontWeight: 600, color: '#6E6E73', textTransform: 'uppercase', letterSpacing: '0.08em' }}>
            Quick Flow:
          </span>
          {[
            { label: 'Build auth', prompt: 'Build auth' },
            { label: 'Run pytest suite', prompt: 'Run sandbox verification checks' },
            { label: 'Inspect file tree', prompt: 'Inspect workspace file tree & dependencies' },
            { label: 'Verify repository status', prompt: 'Inspect active repository status & branch' },
          ].map((pill, idx) => (
            <button
              key={idx}
              onClick={() => handleOneClickBuild(pill.prompt)}
              disabled={isRunningFlow}
              style={{
                padding: '4px 10px',
                borderRadius: 6,
                background: '#111113',
                border: '1px solid #26262A',
                color: '#A1A1AA',
                fontSize: 12,
                cursor: isRunningFlow ? 'not-allowed' : 'pointer',
                transition: 'all 120ms ease',
              }}
              onMouseEnter={(e) => {
                e.currentTarget.style.borderColor = '#323238';
                e.currentTarget.style.color = '#FFFFFF';
              }}
              onMouseLeave={(e) => {
                e.currentTarget.style.borderColor = '#26262A';
                e.currentTarget.style.color = '#A1A1AA';
              }}
            >
              {pill.label}
            </button>
          ))}
        </div>
      </div>

      {/* ── Phase 1: Requirement Compiler & DAG Locking ── */}
      {requirementState && requirementState.status !== 'UNCOMPILED' && (
        <div
          style={{
            background: '#17171A',
            border: '1px solid #26262A',
            borderRadius: 12,
            padding: 16,
            display: 'flex',
            flexDirection: 'column',
            gap: 12,
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <Layers size={16} color="#FFFFFF" />
              <span style={{ fontSize: 13, fontWeight: 600 }}>1. Requirement Compiler DAG</span>
            </div>
            <span
              style={{
                fontSize: 11,
                fontWeight: 600,
                textTransform: 'uppercase',
                letterSpacing: '0.08em',
                padding: '2px 8px',
                borderRadius: 4,
                background: requirementState.status === 'LOCKED' ? 'rgba(48, 209, 88, 0.15)' : 'rgba(255, 159, 10, 0.15)',
                color: requirementState.status === 'LOCKED' ? '#30D158' : '#FF9F0A',
                border: requirementState.status === 'LOCKED' ? '1px solid rgba(48, 209, 88, 0.3)' : '1px solid rgba(255, 159, 10, 0.3)',
              }}
            >
              {requirementState.status}
            </span>
          </div>

          {/* Goal & Known Environment */}
          <div style={{ fontSize: 12, color: '#A1A1AA' }}>
            Goal: <strong style={{ color: '#F4F4F5' }}>{requirementState.goal || goalInput}</strong>
          </div>

          {/* Known Environment Parameters */}
          {requirementState.known_requirements && Object.keys(requirementState.known_requirements).length > 0 && (
            <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
              {Object.entries(requirementState.known_requirements).map(([k, v]) => (
                <span
                  key={k}
                  style={{
                    fontSize: 11,
                    padding: '2px 8px',
                    borderRadius: 4,
                    background: '#111113',
                    border: '1px solid #26262A',
                    color: '#A1A1AA',
                  }}
                >
                  {k}: <strong style={{ color: '#F4F4F5' }}>{String(v)}</strong>
                </span>
              ))}
            </div>
          )}

          {/* Questions if QUESTIONNAIRE_READY */}
          {requirementState.status === 'QUESTIONNAIRE_READY' && requirementState.questions && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10, marginTop: 4 }}>
              {requirementState.questions.map((q) => (
                <div
                  key={q.id}
                  style={{
                    padding: 12,
                    borderRadius: 8,
                    background: '#111113',
                    border: '1px solid #26262A',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: 6,
                  }}
                >
                  <div style={{ fontSize: 13, fontWeight: 600, color: '#F4F4F5' }}>{q.question}</div>
                  <div style={{ fontSize: 11, color: '#6E6E73' }}>{q.description}</div>
                  <div style={{ display: 'flex', gap: 8, marginTop: 4, flexWrap: 'wrap' }}>
                    {q.options.map((opt) => {
                      const isSelected = (selectedAnswers[q.id] || q.default_option) === opt;
                      return (
                        <button
                          key={opt}
                          onClick={() => setSelectedAnswers((prev) => ({ ...prev, [q.id]: opt }))}
                          style={{
                            padding: '4px 10px',
                            borderRadius: 6,
                            background: isSelected ? '#FFFFFF' : '#17171A',
                            color: isSelected ? '#0A0A0B' : '#A1A1AA',
                            border: isSelected ? '1px solid #FFFFFF' : '1px solid #26262A',
                            fontSize: 12,
                            fontWeight: isSelected ? 600 : 400,
                            cursor: 'pointer',
                            transition: 'all 120ms ease',
                          }}
                        >
                          {opt}
                        </button>
                      );
                    })}
                  </div>
                </div>
              ))}

              <button
                onClick={handleLockAndExecute}
                disabled={isRunningFlow}
                style={{
                  height: 36,
                  padding: '0 16px',
                  borderRadius: 8,
                  background: '#FFFFFF',
                  color: '#0A0A0B',
                  border: 'none',
                  fontSize: 13,
                  fontWeight: 600,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: 6,
                  cursor: isRunningFlow ? 'not-allowed' : 'pointer',
                  marginTop: 6,
                }}
              >
                <Play size={13} fill="#0A0A0B" />
                <span>{isRunningFlow ? 'Executing Steps...' : 'Lock Requirements & Run Plan'}</span>
              </button>
            </div>
          )}
        </div>
      )}

      {/* ── Phase 2: Live Execution DAG & Checklist ── */}
      {currentTask && (
        <div
          style={{
            background: '#17171A',
            border: '1px solid #26262A',
            borderRadius: 12,
            padding: 16,
            display: 'flex',
            flexDirection: 'column',
            gap: 12,
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <ListTodo size={16} color="#FFFFFF" />
              <span style={{ fontSize: 13, fontWeight: 600 }}>2. Execution Plan DAG ({currentTask.steps.length} Steps)</span>
            </div>
            <span
              style={{
                fontSize: 11,
                fontWeight: 600,
                textTransform: 'uppercase',
                letterSpacing: '0.08em',
                padding: '2px 8px',
                borderRadius: 4,
                background: currentTask.status === 'COMPLETED' ? 'rgba(48, 209, 88, 0.15)' : 'rgba(255, 159, 10, 0.15)',
                color: currentTask.status === 'COMPLETED' ? '#30D158' : '#FF9F0A',
                border: currentTask.status === 'COMPLETED' ? '1px solid rgba(48, 209, 88, 0.3)' : '1px solid rgba(255, 159, 10, 0.3)',
              }}
            >
              {currentTask.status}
            </span>
          </div>

          {/* Steps Checklist */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            {currentTask.steps.map((step, idx) => {
              const isCompleted = step.status === 'COMPLETED';
              const isRunning = step.status === 'RUNNING';
              const isFailed = step.status === 'FAILED';
              const isExpanded = expandedStepIndex === idx;

              return (
                <div
                  key={idx}
                  style={{
                    borderRadius: 8,
                    background: '#111113',
                    border: '1px solid #26262A',
                    overflow: 'hidden',
                  }}
                >
                  <div
                    onClick={() => setExpandedStepIndex(isExpanded ? null : idx)}
                    style={{
                      padding: '10px 12px',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      cursor: 'pointer',
                      gap: 8,
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', gap: 10, minWidth: 0, flex: 1 }}>
                      {/* Status indicator */}
                      {isCompleted && <CheckCircle2 size={16} color="#30D158" />}
                      {isRunning && (
                        <div
                          style={{
                            width: 14,
                            height: 14,
                            borderRadius: '50%',
                            border: '2px solid #FF9F0A',
                            borderTopColor: 'transparent',
                            animation: 'spin 0.8s linear infinite',
                          }}
                        />
                      )}
                      {isFailed && <AlertCircle size={16} color="#FF453A" />}
                      {!isCompleted && !isRunning && !isFailed && (
                        <div style={{ width: 14, height: 14, borderRadius: '50%', border: '1px solid #6E6E73' }} />
                      )}

                      <span style={{ fontSize: 13, fontWeight: 500, color: isCompleted ? '#F4F4F5' : '#A1A1AA' }}>
                        Step {step.step_number}: {step.description}
                      </span>
                    </div>

                    <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexShrink: 0 }}>
                      {step.tool_name && (
                        <span
                          style={{
                            fontSize: 11,
                            padding: '1px 6px',
                            borderRadius: 4,
                            background: '#17171A',
                            border: '1px solid #26262A',
                            color: '#A1A1AA',
                            fontFamily: 'monospace',
                          }}
                        >
                          {step.tool_name}
                        </span>
                      )}
                      {step.latency_ms !== undefined && step.latency_ms > 0 && (
                        <span style={{ fontSize: 11, color: '#6E6E73' }}>
                          {(step.latency_ms ?? 0).toFixed(0)}ms
                        </span>
                      )}
                      {isExpanded ? <ChevronDown size={14} color="#6E6E73" /> : <ChevronRight size={14} color="#6E6E73" />}
                    </div>
                  </div>

                  {/* Expanded Step Output */}
                  {isExpanded && (
                    <div
                      style={{
                        padding: '10px 12px',
                        background: '#0A0A0B',
                        borderTop: '1px solid #26262A',
                        fontSize: 12,
                        fontFamily: 'monospace',
                        color: '#A1A1AA',
                        maxHeight: 180,
                        overflowY: 'auto',
                        whiteSpace: 'pre-wrap',
                      }}
                    >
                      {step.output ? (
                        typeof step.output === 'string' ? step.output : JSON.stringify(step.output, null, 2)
                      ) : (
                        <span style={{ color: '#6E6E73', fontStyle: 'italic' }}>Pending execution or no output captured.</span>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          {/* Action to re-execute if failed or pending */}
          {currentTask.status !== 'COMPLETED' && (
            <button
              onClick={async () => {
                if (executingTask || isRunningFlow) return;
                setExecutingTask(true);
                try {
                  await executeTask(currentTask.id);
                } finally {
                  setExecutingTask(false);
                }
              }}
              disabled={isRunningFlow || executingTask || currentTask.status === 'EXECUTION' || currentTask.status === 'VERIFYING'}
              style={{
                height: 36,
                padding: '0 16px',
                borderRadius: 8,
                background: '#FFFFFF',
                color: '#0A0A0B',
                border: 'none',
                fontSize: 13,
                fontWeight: 600,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: 6,
                cursor: isRunningFlow || executingTask ? 'not-allowed' : 'pointer',
                marginTop: 4,
              }}
            >
              <Play size={13} fill="#0A0A0B" />
              <span>{isRunningFlow ? 'Running...' : 'Execute Remaining Steps'}</span>
            </button>
          )}
        </div>
      )}

      {/* Real Engineering / Audit Synthesis Report */}
      {currentTask?.synthesis_report && (
        <div
          style={{
            background: '#17171A',
            border: '1px solid rgba(48, 209, 88, 0.3)',
            borderRadius: 12,
            padding: 16,
            display: 'flex',
            flexDirection: 'column',
            gap: 10,
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <Sparkles size={16} color="#30D158" />
            <span style={{ fontSize: 13, fontWeight: 600, color: '#F4F4F5' }}>
              Engineering & Security Analysis Report
            </span>
          </div>
          <div
            style={{
              fontSize: 12.5,
              lineHeight: 1.6,
              color: '#E4E4E7',
              whiteSpace: 'pre-wrap',
              maxHeight: 340,
              overflowY: 'auto',
              padding: 12,
              borderRadius: 8,
              background: '#111113',
              border: '1px solid #26262A',
            }}
          >
            {currentTask.synthesis_report}
          </div>
        </div>
      )}

      {/* ── Phase 3: Closed-Loop Verification & Real Logs ── */}
      {currentVerification && (
        <div
          style={{
            background: '#17171A',
            border: '1px solid #26262A',
            borderRadius: 12,
            padding: 16,
            display: 'flex',
            flexDirection: 'column',
            gap: 12,
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <ShieldCheck size={18} color={currentVerification.is_verified ? '#30D158' : '#FF453A'} />
              <span style={{ fontSize: 13, fontWeight: 600 }}>
                3. Closed-Loop Verification Suite
              </span>
            </div>
            <span
              style={{
                fontSize: 11,
                fontWeight: 600,
                textTransform: 'uppercase',
                letterSpacing: '0.08em',
                padding: '2px 8px',
                borderRadius: 4,
                background: currentVerification.is_verified ? 'rgba(48, 209, 88, 0.15)' : 'rgba(255, 69, 58, 0.15)',
                color: currentVerification.is_verified ? '#30D158' : '#FF453A',
                border: currentVerification.is_verified ? '1px solid rgba(48, 209, 88, 0.3)' : '1px solid rgba(255, 69, 58, 0.3)',
              }}
            >
              {currentVerification.is_verified ? '✅ VERIFIED (PASS)' : '❌ VERIFICATION FAILED'}
            </span>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: 16, fontSize: 12, color: '#A1A1AA' }}>
            <div>
              Confidence Score:{' '}
              <strong style={{ color: currentVerification.is_verified ? '#30D158' : '#FF453A' }}>
                {((currentVerification.confidence_score ?? 1.0) * 100).toFixed(0)}%
              </strong>
            </div>
            <div>
              Total Latency:{' '}
              <strong style={{ color: '#F4F4F5' }}>
                {(currentVerification.total_latency_ms ?? 25.0).toFixed(0)}ms
              </strong>
            </div>
          </div>

          {/* Verification Checks Details */}
          {currentVerification.check_details && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              {Object.entries(currentVerification.check_details).map(([name, check]) => (
                <div
                  key={name}
                  style={{
                    padding: '8px 12px',
                    borderRadius: 6,
                    background: '#111113',
                    border: '1px solid #26262A',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: 4,
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 12, fontWeight: 600, color: '#F4F4F5' }}>
                      {check.passed ? <CheckCircle2 size={13} color="#30D158" /> : <AlertCircle size={13} color="#FF453A" />}
                      <span>{name}</span>
                    </div>
                    <span style={{ fontSize: 11, color: '#6E6E73' }}>{(check.latency_ms ?? 0).toFixed(0)}ms</span>
                  </div>
                  <div style={{ fontSize: 11, color: '#A1A1AA', fontFamily: 'monospace' }}>
                    {check.output}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Real Task Execution Logs Accordion (shown even if verification hasn't run) */}
      {currentTask && currentTask.logs && currentTask.logs.length > 0 && (
        <div
          style={{
            background: '#17171A',
            border: '1px solid #26262A',
            borderRadius: 12,
            padding: 16,
            display: 'flex',
            flexDirection: 'column',
            gap: 6,
          }}
        >
          <button
            onClick={() => setShowLogs(!showLogs)}
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: 6,
              background: 'transparent',
                  border: 'none',
                  color: '#A1A1AA',
                  fontSize: 12,
                  cursor: 'pointer',
                  padding: 0,
                  textAlign: 'left',
                }}
              >
                {showLogs ? <ChevronDown size={14} /> : <ChevronRight size={14} />}
                <span>View Real Task Logs ({currentTask.logs.length} entries)</span>
              </button>

              {showLogs && (
                <div
                  style={{
                    padding: 10,
                    borderRadius: 8,
                    background: '#0A0A0B',
                    border: '1px solid #26262A',
                    fontSize: 11,
                    fontFamily: 'monospace',
                    color: '#A1A1AA',
                    maxHeight: 180,
                    overflowY: 'auto',
                    lineHeight: 1.45,
                  }}
                >
                  {currentTask.logs.map((log, idx) => (
                    <div key={idx} style={{ marginBottom: 2 }}>{log}</div>
                  ))}
                </div>
              )}
            </div>
      )}
    </div>
  );
};

