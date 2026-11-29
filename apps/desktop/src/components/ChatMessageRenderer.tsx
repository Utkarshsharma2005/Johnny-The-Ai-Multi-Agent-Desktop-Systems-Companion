import React, { useState } from 'react';
import { Play, Save, Terminal, CheckCircle2, AlertCircle, Loader2, ShieldAlert } from 'lucide-react';
import { ToolExecutionResult } from '../hooks/useJohnnyApi';

interface ChatMessageRendererProps {
  text: string;
  isAssistant: boolean;
  executeTool?: (toolName: string, args: Record<string, any>, userApproved?: boolean) => Promise<ToolExecutionResult>;
}

interface ParsedSegment {
  type: 'text' | 'code';
  lang?: string;
  content: string;
}

const SHELL_LANGS = new Set(['bash', 'sh', 'zsh', 'shell', 'console', 'cmd', 'powershell']);

const DEFAULT_FILENAMES: Record<string, string> = {
  python: 'solution.py',
  py: 'solution.py',
  rust: 'main.rs',
  rs: 'main.rs',
  typescript: 'index.ts',
  ts: 'index.ts',
  tsx: 'Component.tsx',
  javascript: 'index.js',
  js: 'index.js',
  html: 'index.html',
  css: 'styles.css',
  json: 'config.json',
};

function parseMessageSegments(text: string): ParsedSegment[] {
  const regex = /```([a-zA-Z0-9_-]*)\n([\s\S]*?)```/g;
  const segments: ParsedSegment[] = [];
  let lastIndex = 0;
  let match: RegExpExecArray | null;

  while ((match = regex.exec(text)) !== null) {
    if (match.index > lastIndex) {
      segments.push({ type: 'text', content: text.slice(lastIndex, match.index) });
    }
    segments.push({
      type: 'code',
      lang: (match[1] || 'text').toLowerCase(),
      content: match[2].trimEnd(),
    });
    lastIndex = regex.lastIndex;
  }

  if (lastIndex < text.length) {
    segments.push({ type: 'text', content: text.slice(lastIndex) });
  }

  return segments;
}

const CodeBlockWithActions: React.FC<{
  lang: string;
  code: string;
  isAssistant: boolean;
  executeTool?: ChatMessageRendererProps['executeTool'];
}> = ({ lang, code, isAssistant, executeTool }) => {
  const isShell = SHELL_LANGS.has(lang);
  const [running, setRunning] = useState(false);
  const [denying, setDenying] = useState(false);
  const [result, setResult] = useState<any | null>(null);
  const [pendingApproval, setPendingApproval] = useState<any | null>(null);
  const [fileName, setFileName] = useState(DEFAULT_FILENAMES[lang] || `snippet.${lang || 'txt'}`);
  const [showFileInput, setShowFileInput] = useState(false);

  const handleRunCommand = async (approved = false, approvalId?: string) => {
    if (!executeTool) return;
    setRunning(true);
    setPendingApproval(null);
    try {
      let res: any;
      if (approvalId) {
        const execRes = await fetch('http://127.0.0.1:8000/api/v1/tools/execute', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            tool_name: 'run_terminal_command',
            arguments: { command: code },
            approval_id: approvalId,
          }),
        });
        res = await execRes.json();
      } else {
        res = await executeTool('run_terminal_command', { command: code }, approved);
      }

      if (res?.approval_required && res?.approval) {
        setPendingApproval(res.approval);
      } else {
        setResult(res);
      }
    } catch (e: any) {
      setResult({ success: false, error: e?.message || 'Execution failed' });
    } finally {
      setRunning(false);
    }
  };

  const handleApproveAndRun = async () => {
    if (!pendingApproval?.id || running || denying) return;
    setRunning(true);
    try {
      const permRes = await fetch(`http://127.0.0.1:8000/api/v1/agent-bus/permissions/${pendingApproval.id}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ approved: true }),
      });
      if (!permRes.ok) {
        const permData = await permRes.json().catch(() => ({}));
        throw new Error(permData.detail || `Permission grant failed (${permRes.status})`);
      }
      await handleRunCommand(true, pendingApproval.id);
    } catch (e: any) {
      setResult({ success: false, error: e?.message || 'Approval failed' });
      setRunning(false);
    }
  };

  const handleWriteFile = async () => {
    if (!executeTool || !fileName.trim()) return;
    setRunning(true);
    try {
      const res = await executeTool('write_file', {
        file_path: fileName.trim(),
        content: code,
      }, true);
      setResult(res);
      setShowFileInput(false);
    } catch (e: any) {
      setResult({ success: false, error: e?.message || 'Write failed' });
    } finally {
      setRunning(false);
    }
  };

  return (
    <div
      style={{
        margin: '8px 0',
        borderRadius: 8,
        background: '#0A0A0B',
        border: '1px solid #26262A',
        overflow: 'hidden',
      }}
    >
      {/* Code Header Bar */}
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          padding: '6px 10px',
          background: '#111113',
          borderBottom: '1px solid #26262A',
          fontSize: 11,
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 6, color: '#A1A1AA', fontFamily: 'monospace' }}>
          <Terminal size={12} color={isShell ? '#30D158' : '#A1A1AA'} />
          <span>{lang || 'code'}</span>
        </div>

        {isAssistant && executeTool && (
          <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
            {isShell ? (
              <button
                onClick={() => handleRunCommand(false)}
                disabled={running}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: 5,
                  padding: '3px 9px',
                  borderRadius: 5,
                  background: '#30D158',
                  color: '#0A0A0B',
                  border: 'none',
                  fontSize: 11,
                  fontWeight: 700,
                  cursor: running ? 'wait' : 'pointer',
                }}
              >
                {running ? <Loader2 size={11} style={{ animation: 'spin 1s linear infinite' }} /> : <Play size={11} fill="#0A0A0B" />}
                <span>{running ? 'Running...' : 'Run in Terminal'}</span>
              </button>
            ) : (
              <>
                {showFileInput ? (
                  <div style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
                    <input
                      type="text"
                      value={fileName}
                      onChange={(e) => setFileName(e.target.value)}
                      style={{
                        height: 22,
                        width: 120,
                        borderRadius: 4,
                        background: '#0A0A0B',
                        border: '1px solid #323238',
                        color: '#F4F4F5',
                        fontSize: 11,
                        padding: '0 6px',
                        fontFamily: 'monospace',
                      }}
                    />
                    <button
                      onClick={handleWriteFile}
                      disabled={running}
                      style={{
                        padding: '3px 8px',
                        borderRadius: 4,
                        background: '#FFFFFF',
                        color: '#0A0A0B',
                        border: 'none',
                        fontSize: 11,
                        fontWeight: 700,
                        cursor: 'pointer',
                      }}
                    >
                      Save
                    </button>
                  </div>
                ) : (
                  <button
                    onClick={() => setShowFileInput(true)}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: 5,
                      padding: '3px 9px',
                      borderRadius: 5,
                      background: '#17171A',
                      color: '#F4F4F5',
                      border: '1px solid #26262A',
                      fontSize: 11,
                      fontWeight: 600,
                      cursor: 'pointer',
                    }}
                  >
                    <Save size={11} />
                    <span>Write to File</span>
                  </button>
                )}
              </>
            )}
          </div>
        )}
      </div>

      {/* Code Content */}
      <pre
        style={{
          margin: 0,
          padding: '10px 12px',
          fontSize: 12,
          fontFamily: 'monospace',
          color: '#E4E4E7',
          overflowX: 'auto',
          lineHeight: 1.5,
        }}
      >
        {code}
      </pre>

      {/* Inline Approval Prompt if command requires Level 2/3 approval */}
      {pendingApproval && (
        <div
          style={{
            padding: '8px 12px',
            background: '#17171A',
            borderTop: '1px solid rgba(255, 159, 10, 0.35)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 10,
            fontSize: 11,
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 6, color: '#FF9F0A' }}>
            <ShieldAlert size={14} />
            <span>Elevated command requires your approval to execute.</span>
          </div>
          <div style={{ display: 'flex', gap: 6 }}>
            <button
              onClick={async () => {
                if (denying || running || !pendingApproval?.id) return;
                setDenying(true);
                try {
                  const res = await fetch(`http://127.0.0.1:8000/api/v1/agent-bus/permissions/${pendingApproval.id}`, {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ approved: false }),
                  });
                  if (!res.ok) {
                    const data = await res.json().catch(() => ({}));
                    throw new Error(data.detail || `Denial failed (${res.status})`);
                  }
                  setPendingApproval(null);
                } catch (e: any) {
                  setResult({ success: false, error: e?.message || 'Denial failed' });
                } finally {
                  setDenying(false);
                }
              }}
              disabled={denying || running}
              style={{
                padding: '3px 8px',
                borderRadius: 4,
                background: 'transparent',
                border: '1px solid #26262A',
                color: '#A1A1AA',
                cursor: denying || running ? 'not-allowed' : 'pointer',
                fontSize: 11,
              }}
            >
              Deny
            </button>
            <button
              onClick={handleApproveAndRun}
              disabled={running || denying}
              style={{
                padding: '3px 10px',
                borderRadius: 4,
                background: '#30D158',
                color: '#0A0A0B',
                border: 'none',
                fontWeight: 700,
                cursor: running || denying ? 'not-allowed' : 'pointer',
                fontSize: 11,
              }}
            >
              ✓ Allow & Run
            </button>
          </div>
        </div>
      )}

      {/* Execution Output Box */}
      {result && (
        <div
          style={{
            padding: '8px 12px',
            background: '#111113',
            borderTop: '1px solid #26262A',
            fontSize: 11.5,
            fontFamily: 'monospace',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginBottom: 4 }}>
            {result.success ? (
              <CheckCircle2 size={13} color="#30D158" />
            ) : (
              <AlertCircle size={13} color="#FF453A" />
            )}
            <span style={{ fontWeight: 700, color: result.success ? '#30D158' : '#FF453A' }}>
              {result.success ? 'Executed Successfully' : 'Execution Failed'}
            </span>
          </div>
          <pre
            style={{
              margin: 0,
              color: '#A1A1AA',
              whiteSpace: 'pre-wrap',
              wordBreak: 'break-word',
              maxHeight: 160,
              overflowY: 'auto',
            }}
          >
            {(typeof result.output === 'object' && result.output !== null
              ? JSON.stringify(result.output, null, 2)
              : result.output) || result.error || JSON.stringify(result)}
          </pre>
        </div>
      )}
    </div>
  );
};

export const ChatMessageRenderer: React.FC<ChatMessageRendererProps> = ({
  text,
  isAssistant,
  executeTool,
}) => {
  if (!text) return null;
  const segments = parseMessageSegments(text);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
      {segments.map((seg, idx) =>
        seg.type === 'code' ? (
          <CodeBlockWithActions
            key={idx}
            lang={seg.lang || 'text'}
            code={seg.content}
            isAssistant={isAssistant}
            executeTool={executeTool}
          />
        ) : (
          <span key={idx} style={{ whiteSpace: 'pre-wrap' }}>
            {seg.content}
          </span>
        )
      )}
    </div>
  );
};
