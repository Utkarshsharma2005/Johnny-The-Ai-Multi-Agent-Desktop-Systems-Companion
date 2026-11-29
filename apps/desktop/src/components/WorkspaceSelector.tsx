import React, { useState, useEffect } from 'react';
import { FolderGit2, GitBranch, Check, AlertCircle, ChevronDown } from 'lucide-react';

export interface WorkspaceInfo {
  active_workspace: string;
  name: string;
  is_git_repo: boolean;
  branch: string;
  languages: string[];
  recent: string[];
}

interface WorkspaceSelectorProps {
  onWorkspaceChanged?: (info: WorkspaceInfo) => void;
}

export const WorkspaceSelector: React.FC<WorkspaceSelectorProps> = ({ onWorkspaceChanged }) => {
  const [info, setInfo] = useState<WorkspaceInfo | null>(null);
  const [pathInput, setPathInput] = useState('');
  const [isEditing, setIsEditing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const switchStartedRef = React.useRef(false);

  const fetchCurrent = async () => {
    try {
      const res = await fetch('http://127.0.0.1:8000/api/v1/workspace/current');
      if (res.ok) {
        const data = await res.json();
        setInfo(data);
        if (!switchStartedRef.current) {
          setPathInput(data.active_workspace);
        }
      } else {
        setError(`Failed to load workspace (${res.status}).`);
      }
    } catch {
      setError('Failed to connect to workspace service.');
    }
  };

  useEffect(() => {
    fetchCurrent();
  }, []);

  const handleSwitch = async (targetPath?: string) => {
    const chosen = (targetPath || pathInput).trim();
    if (!chosen || loading) return;
    switchStartedRef.current = true;
    setLoading(true);
    setError(null);
    try {
      const res = await fetch('http://127.0.0.1:8000/api/v1/workspace/select', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ path: chosen }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.detail || 'Invalid directory');
      setInfo(data);
      setPathInput(data.active_workspace);
      setIsEditing(false);
      onWorkspaceChanged?.(data);
      window.dispatchEvent(new CustomEvent('johnny:workspace-changed', { detail: data }));
    } catch (e: any) {
      setError(e?.message || 'Failed to switch workspace');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div
      style={{
        background: '#17171A',
        border: '1px solid #26262A',
        borderRadius: 12,
        padding: '12px 14px',
        display: 'flex',
        flexDirection: 'column',
        gap: 10,
        color: '#F4F4F5',
      }}
    >
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, minWidth: 0 }}>
          <div
            style={{
              width: 30,
              height: 30,
              borderRadius: 8,
              background: '#111113',
              border: '1px solid #26262A',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              flexShrink: 0,
            }}
          >
            <FolderGit2 size={15} color="#30D158" />
          </div>
          <div style={{ minWidth: 0 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
              <span style={{ fontSize: 13, fontWeight: 700, color: '#F4F4F5' }}>
                {info?.name || 'Active Project'}
              </span>
              {info?.is_git_repo && info.branch && (
                <span
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: 4,
                    fontSize: 10.5,
                    fontWeight: 600,
                    padding: '1px 6px',
                    borderRadius: 4,
                    background: 'rgba(48,209,88,0.12)',
                    color: '#30D158',
                    border: '1px solid rgba(48,209,88,0.25)',
                  }}
                >
                  <GitBranch size={10} />
                  {info.branch}
                </span>
              )}
              {info?.languages?.map((lang) => (
                <span
                  key={lang}
                  style={{
                    fontSize: 10,
                    padding: '1px 6px',
                    borderRadius: 4,
                    background: '#111113',
                    border: '1px solid #26262A',
                    color: '#A1A1AA',
                  }}
                >
                  {lang}
                </span>
              ))}
            </div>
            <div
              style={{
                fontSize: 11,
                color: '#6E6E73',
                fontFamily: 'monospace',
                overflow: 'hidden',
                textOverflow: 'ellipsis',
                whiteSpace: 'nowrap',
                marginTop: 2,
              }}
            >
              {info?.active_workspace || 'Loading workspace...'}
            </div>
          </div>
        </div>

        <button
          onClick={() => setIsEditing((prev) => !prev)}
          style={{
            padding: '5px 10px',
            borderRadius: 6,
            background: '#111113',
            border: '1px solid #26262A',
            color: '#F4F4F5',
            fontSize: 11.5,
            fontWeight: 600,
            cursor: 'pointer',
            display: 'flex',
            alignItems: 'center',
            gap: 4,
            flexShrink: 0,
          }}
        >
          <span>Change Folder</span>
          <ChevronDown size={12} />
        </button>
      </div>

      {isEditing && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 8, paddingTop: 4, borderTop: '1px solid #26262A' }}>
          <div style={{ display: 'flex', gap: 6 }}>
            <input
              type="text"
              value={pathInput}
              disabled={loading}
              onChange={(e) => {
                switchStartedRef.current = true;
                setPathInput(e.target.value);
              }}
              onKeyDown={(e) => {
                if (e.key === 'Enter') handleSwitch();
              }}
              placeholder="/home/user/Projects/my-project"
              style={{
                flex: 1,
                height: 32,
                borderRadius: 6,
                background: '#0A0A0B',
                border: '1px solid #26262A',
                padding: '0 10px',
                color: '#F4F4F5',
                fontSize: 12,
                fontFamily: 'monospace',
                outline: 'none',
              }}
            />
            <button
              onClick={() => handleSwitch()}
              disabled={loading}
              style={{
                height: 32,
                padding: '0 12px',
                borderRadius: 6,
                background: '#FFFFFF',
                color: '#0A0A0B',
                border: 'none',
                fontSize: 12,
                fontWeight: 700,
                cursor: loading ? 'wait' : 'pointer',
                display: 'flex',
                alignItems: 'center',
                gap: 4,
              }}
            >
              <Check size={12} />
              <span>{loading ? 'Loading...' : 'Set Project'}</span>
            </button>
          </div>

          {info?.recent && info.recent.length > 0 && (
            <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
              <span style={{ fontSize: 10.5, color: '#6E6E73' }}>Recent:</span>
              {info.recent.slice(0, 4).map((rp) => (
                <button
                  key={rp}
                  disabled={loading}
                  onClick={() => handleSwitch(rp)}
                  style={{
                    fontSize: 10.5,
                    padding: '2px 8px',
                    borderRadius: 4,
                    background: '#111113',
                    border: '1px solid #26262A',
                    color: '#A1A1AA',
                    fontFamily: 'monospace',
                    cursor: loading ? 'wait' : 'pointer',
                  }}
                >
                  {rp.split('/').pop() || rp}
                </button>
              ))}
            </div>
          )}

          {error && (
            <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 11, color: '#FF453A' }}>
              <AlertCircle size={12} />
              <span>{error}</span>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
