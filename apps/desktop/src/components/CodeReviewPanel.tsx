import React, { useState, useEffect, useCallback } from 'react';
import {
  ShieldAlert,
  GitCommit,
  SearchCode,
  Wrench,
  CheckCircle2,
  AlertCircle,
  Loader2,
  FileWarning,
  RefreshCw,
} from 'lucide-react';

interface CommitEntry {
  hash: string;
  short_hash: string;
  author: string;
  relative_date: string;
  message: string;
}

interface ReviewIssue {
  id: string;
  severity: 'critical' | 'high' | 'medium' | 'low';
  file: string;
  line: number;
  title: string;
  description: string;
  original_snippet?: string;
  fixed_snippet?: string;
  source?: string;
}

const SEV_COLOR: Record<string, string> = {
  critical: '#FF453A',
  high: '#FF9F0A',
  medium: '#FBBF24',
  low: '#A1A1AA',
};

export const CodeReviewPanel: React.FC = () => {
  const [commits, setCommits] = useState<CommitEntry[]>([]);
  const [uncommitted, setUncommitted] = useState<{ status: string; file: string }[]>([]);
  const [isGitRepo, setIsGitRepo] = useState(false);
  const [reviewing, setReviewing] = useState(false);
  const [reviewResult, setReviewResult] = useState<{
    workspace?: string;
    summary: string;
    risk_level: string;
    files_analyzed: string[];
    issues: ReviewIssue[];
    commit_hash?: string | null;
  } | null>(null);
  const [fixingIds, setFixingIds] = useState<Set<string>>(new Set());
  const [fixedIds, setFixedIds] = useState<Set<string>>(new Set());
  const [fixMessage, setFixMessage] = useState<string | null>(null);
  const commitsReqIdRef = React.useRef(0);

  const loadCommits = useCallback(async () => {
    const reqId = ++commitsReqIdRef.current;
    try {
      const res = await fetch('http://127.0.0.1:8000/api/v1/review/commits?limit=12');
      if (res.ok && reqId === commitsReqIdRef.current) {
        const data = await res.json();
        setIsGitRepo(Boolean(data.is_git_repo));
        setCommits(data.commits || []);
        setUncommitted(data.uncommitted_files || []);
      }
    } catch {}
  }, []);

  useEffect(() => {
    loadCommits();
    const onWsChange = () => {
      setCommits([]);
      setUncommitted([]);
      setReviewResult(null);
      setFixedIds(new Set());
      setFixMessage(null);
      loadCommits();
    };
    window.addEventListener('johnny:workspace-changed', onWsChange);
    return () => window.removeEventListener('johnny:workspace-changed', onWsChange);
  }, [loadCommits]);

  const runReview = async (commitHash?: string) => {
    setReviewing(true);
    setFixMessage(null);
    setFixedIds(new Set());
    try {
      const res = await fetch('http://127.0.0.1:8000/api/v1/review/analyze', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ commit_hash: commitHash || null }),
      });
      if (!res.ok) {
        const errData = await res.json().catch(() => ({}));
        throw new Error(errData.detail || `Review failed (${res.status})`);
      }
      const data = await res.json();
      setReviewResult(data);
    } catch (e: any) {
      setReviewResult(null);
      setFixMessage(`✗ Review failed: ${e?.message || 'Unable to analyze workspace.'}`);
    } finally {
      setReviewing(false);
    }
  };

  const handleApplyFix = async (issue: ReviewIssue) => {
    if (!issue.original_snippet || !issue.fixed_snippet || fixingIds.has(issue.id)) return;
    setFixingIds((prev) => new Set(prev).add(issue.id));
    setFixMessage(null);
    try {
      const res = await fetch('http://127.0.0.1:8000/api/v1/review/fix', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          file_path: issue.file,
          original_snippet: issue.original_snippet,
          fixed_snippet: issue.fixed_snippet,
          workspace: reviewResult?.workspace || undefined,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.detail || 'Patch failed');
      setFixedIds((prev) => new Set(prev).add(issue.id));
      setFixMessage(`✓ ${issue.file}: ${data.message}`);
      await loadCommits();
    } catch (e: any) {
      setFixMessage(`✗ Failed to patch ${issue.file}: ${e?.message}`);
    } finally {
      setFixingIds((prev) => {
        const next = new Set(prev);
        next.delete(issue.id);
        return next;
      });
    }
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 14, color: '#F4F4F5' }}>
      {/* Action Header */}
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
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 14, fontWeight: 600 }}>
            <SearchCode size={17} color="#30D158" />
            <span>Code Review &amp; Issue Analyzer</span>
          </div>
          <div style={{ fontSize: 11.5, color: '#A1A1AA', marginTop: 2 }}>
            Scans real git diffs, files, security risks, and syntax — and patches issues directly.
          </div>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <button
            onClick={loadCommits}
            style={{
              width: 34,
              height: 34,
              borderRadius: 8,
              background: '#111113',
              border: '1px solid #26262A',
              color: '#A1A1AA',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              cursor: 'pointer',
            }}
            title="Refresh Git History"
          >
            <RefreshCw size={14} />
          </button>
          <button
            onClick={() => runReview()}
            disabled={reviewing}
            style={{
              height: 34,
              padding: '0 14px',
              borderRadius: 8,
              background: '#FFFFFF',
              color: '#0A0A0B',
              border: 'none',
              fontSize: 12,
              fontWeight: 700,
              display: 'flex',
              alignItems: 'center',
              gap: 6,
              cursor: reviewing ? 'wait' : 'pointer',
            }}
          >
            {reviewing ? <Loader2 size={14} style={{ animation: 'spin 1s linear infinite' }} /> : <SearchCode size={14} />}
            <span>{reviewing ? 'Analyzing Code...' : 'Review Working Changes'}</span>
          </button>
        </div>
      </div>

      {/* Uncommitted Changes Bar */}
      {uncommitted.length > 0 && (
        <div
          style={{
            background: '#17171A',
            border: '1px solid #26262A',
            borderRadius: 10,
            padding: '10px 14px',
            display: 'flex',
            alignItems: 'center',
            gap: 8,
            flexWrap: 'wrap',
            fontSize: 11.5,
          }}
        >
          <span style={{ fontWeight: 600, color: '#FF9F0A' }}>
            {uncommitted.length} Uncommitted Changes:
          </span>
          {uncommitted.slice(0, 6).map((u, idx) => (
            <span
              key={idx}
              style={{
                padding: '1px 6px',
                borderRadius: 4,
                background: '#111113',
                border: '1px solid #26262A',
                fontFamily: 'monospace',
                color: '#D4D4D8',
                fontSize: 11,
              }}
            >
              {u.status} {u.file}
            </span>
          ))}
        </div>
      )}

      {/* Review Report & Auto-Fix Cards */}
      {reviewResult && (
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
            <div style={{ fontSize: 13, fontWeight: 600 }}>
              Review Findings ({reviewResult.issues.length} issues · {reviewResult.files_analyzed.length} files scanned)
            </div>
            <span
              style={{
                fontSize: 10.5,
                fontWeight: 700,
                textTransform: 'uppercase',
                padding: '2px 8px',
                borderRadius: 4,
                background: '#111113',
                border: `1px solid ${SEV_COLOR[reviewResult.risk_level] || '#30D158'}`,
                color: SEV_COLOR[reviewResult.risk_level] || '#30D158',
              }}
            >
              {reviewResult.risk_level}
            </span>
          </div>

          <div style={{ fontSize: 12, color: '#D4D4D8', lineHeight: 1.5, background: '#111113', padding: '10px 12px', borderRadius: 8, border: '1px solid #26262A' }}>
            {reviewResult.summary}
          </div>

          {fixMessage && (
            <div
              style={{
                padding: '8px 12px',
                borderRadius: 8,
                background: fixMessage.startsWith('✓') ? 'rgba(48,209,88,0.12)' : 'rgba(255,69,58,0.12)',
                border: fixMessage.startsWith('✓') ? '1px solid rgba(48,209,88,0.3)' : '1px solid rgba(255,69,58,0.3)',
                color: fixMessage.startsWith('✓') ? '#30D158' : '#FF453A',
                fontSize: 12,
              }}
            >
              {fixMessage}
            </div>
          )}

          {reviewResult.issues.length === 0 ? (
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, color: '#30D158', fontSize: 12, padding: '6px 0' }}>
              <CheckCircle2 size={15} />
              <span>Clean! No issues found in analyzed files.</span>
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              {reviewResult.issues.map((issue) => {
                const isFixed = fixedIds.has(issue.id);
                const sevCol = SEV_COLOR[issue.severity] || '#A1A1AA';
                return (
                  <div
                    key={issue.id}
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
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                        {issue.severity === 'critical' || issue.severity === 'high' ? (
                          <ShieldAlert size={14} color={sevCol} />
                        ) : (
                          <FileWarning size={14} color={sevCol} />
                        )}
                        <span style={{ fontSize: 12.5, fontWeight: 600, color: '#F4F4F5' }}>
                          {issue.title}
                        </span>
                        <span style={{ fontSize: 10, fontWeight: 700, textTransform: 'uppercase', color: sevCol }}>
                          {issue.severity}
                        </span>
                      </div>
                      <span style={{ fontSize: 11, color: '#6E6E73', fontFamily: 'monospace' }}>
                        {issue.file}:{issue.line}
                      </span>
                    </div>

                    <div style={{ fontSize: 12, color: '#A1A1AA', lineHeight: 1.45 }}>
                      {issue.description}
                    </div>

                    {issue.original_snippet && issue.fixed_snippet && (
                      <div style={{ display: 'flex', flexDirection: 'column', gap: 6, marginTop: 4 }}>
                        <pre style={{ margin: 0, padding: 8, borderRadius: 6, background: '#0A0A0B', border: '1px solid #26262A', fontSize: 11, fontFamily: 'monospace', color: '#30D158', overflowX: 'auto' }}>
                          {issue.fixed_snippet}
                        </pre>
                        <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
                          {isFixed ? (
                            <span style={{ fontSize: 11, fontWeight: 700, color: '#30D158', display: 'flex', alignItems: 'center', gap: 4 }}>
                              <CheckCircle2 size={13} /> Patched
                            </span>
                          ) : (
                            <button
                              onClick={() => handleApplyFix(issue)}
                              disabled={fixingIds.has(issue.id)}
                              style={{
                                padding: '5px 12px',
                                borderRadius: 6,
                                background: '#30D158',
                                color: '#0A0A0B',
                                border: 'none',
                                fontSize: 11,
                                fontWeight: 700,
                                cursor: fixingIds.has(issue.id) ? 'wait' : 'pointer',
                                display: 'flex',
                                alignItems: 'center',
                                gap: 5,
                              }}
                            >
                              <Wrench size={12} />
                              <span>{fixingIds.has(issue.id) ? 'Applying Fix...' : 'Apply Fix'}</span>
                            </button>
                          )}
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* Commit History */}
      <div
        style={{
          background: '#17171A',
          border: '1px solid #26262A',
          borderRadius: 12,
          padding: 16,
          display: 'flex',
          flexDirection: 'column',
          gap: 10,
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 13, fontWeight: 600 }}>
          <GitCommit size={15} color="#A1A1AA" />
          <span>Commit History ({commits.length})</span>
        </div>

        {!isGitRepo ? (
          <div style={{ fontSize: 12, color: '#6E6E73' }}>
            Selected workspace is not a Git repository. Code analysis still scans project source files directly.
          </div>
        ) : commits.length === 0 ? (
          <div style={{ fontSize: 12, color: '#6E6E73' }}>No commits found in repository.</div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 6, maxHeight: 240, overflowY: 'auto' }}>
            {commits.map((c) => (
              <div
                key={c.hash}
                style={{
                  padding: '8px 10px',
                  borderRadius: 8,
                  background: '#111113',
                  border: '1px solid #26262A',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: 10,
                }}
              >
                <div style={{ minWidth: 0 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                    <span style={{ fontSize: 11, fontFamily: 'monospace', color: '#FF9F0A', fontWeight: 600 }}>
                      {c.short_hash}
                    </span>
                    <span style={{ fontSize: 12, color: '#F4F4F5', fontWeight: 500, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                      {c.message}
                    </span>
                  </div>
                  <div style={{ fontSize: 10.5, color: '#6E6E73', marginTop: 2 }}>
                    {c.author} · {c.relative_date}
                  </div>
                </div>
                <button
                  onClick={() => runReview(c.hash)}
                  disabled={reviewing}
                  style={{
                    padding: '4px 10px',
                    borderRadius: 6,
                    background: '#17171A',
                    border: '1px solid #26262A',
                    color: '#F4F4F5',
                    fontSize: 11,
                    fontWeight: 600,
                    cursor: reviewing ? 'wait' : 'pointer',
                    flexShrink: 0,
                  }}
                >
                  Review Commit
                </button>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
