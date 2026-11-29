import React, { useState, useEffect } from 'react';
import {
  Brain,
  Search,
  Plus,
  Trash2,
  Tag,
  RefreshCw,
  User,
  FolderGit2,
  Zap,
  X,
} from 'lucide-react';
import { MemoryItem } from '../hooks/useJohnnyApi';

interface MemoryPanelProps {
  memoryItems: MemoryItem[];
  queryMemory: (term?: string, tier?: string) => Promise<any>;
  recordMemory: (tier: string, key: string, value: string, tags?: string[]) => Promise<boolean>;
  clearMemoryTier: (tier: string) => Promise<boolean>;
}

const TIER_META: Record<string, { label: string; desc: string; icon: React.ReactNode; color: string }> = {
  long_term: {
    label: 'User Preferences',
    desc: 'Cross-project habits, identity & coding style',
    icon: <User size={14} color="#30D158" />,
    color: '#30D158',
  },
  project: {
    label: 'Project Stack',
    desc: 'Repository architecture, ports & frameworks',
    icon: <FolderGit2 size={14} color="#FF9F0A" />,
    color: '#FF9F0A',
  },
  short_term: {
    label: 'Active Session',
    desc: 'Recent conversational working memory',
    icon: <Zap size={14} color="#A1A1AA" />,
    color: '#A1A1AA',
  },
};

export const MemoryPanel: React.FC<MemoryPanelProps> = ({
  memoryItems,
  queryMemory,
  recordMemory,
  clearMemoryTier,
}) => {
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedTier, setSelectedTier] = useState<string>('all');
  const [newKey, setNewKey] = useState('');
  const [newValue, setNewValue] = useState('');
  const [newTags, setNewTags] = useState('');
  const [newTier, setNewTier] = useState<string>('project');
  const [showAddForm, setShowAddForm] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  useEffect(() => {
    queryMemory(searchTerm, selectedTier === 'all' ? undefined : selectedTier);
  }, [searchTerm, selectedTier, queryMemory]);

  const handleRecord = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newKey.trim() || !newValue.trim()) return;
    const tagArray = newTags.split(',').map((t) => t.trim()).filter(Boolean);
    const success = await recordMemory(newTier, newKey.trim(), newValue.trim(), tagArray);
    if (success) {
      setNewKey('');
      setNewValue('');
      setNewTags('');
      setShowAddForm(false);
    }
  };

  const handleDeleteItem = async (tier: string, itemId: string) => {
    setDeleteError(null);
    try {
      const res = await fetch(`http://127.0.0.1:8000/api/v1/memory/item/${tier}/${itemId}`, {
        method: 'DELETE',
      });
      if (res.ok) {
        await queryMemory(searchTerm, selectedTier === 'all' ? undefined : selectedTier);
      } else {
        const data = await res.json().catch(() => ({}));
        setDeleteError(data.detail || `Failed to delete memory item (${res.status}).`);
      }
    } catch (e: any) {
      setDeleteError(e?.message || 'Failed to delete memory item.');
    }
  };

  const handleClearTier = async (tier: string) => {
    if (window.confirm(`Clear all entries in '${tier.replace('_', ' ')}' memory?`)) {
      await clearMemoryTier(tier);
    }
  };

  const counts = {
    long_term: memoryItems.filter((i) => i.tier === 'long_term').length,
    project: memoryItems.filter((i) => i.tier === 'project').length,
    short_term: memoryItems.filter((i) => i.tier === 'short_term').length,
  };

  return (
    <div
      style={{
        background: '#17171A',
        border: '1px solid #26262A',
        borderRadius: 12,
        padding: 16,
        display: 'flex',
        flexDirection: 'column',
        gap: 14,
        color: '#F4F4F5',
      }}
    >
      {/* Header */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <div
            style={{
              width: 32,
              height: 32,
              borderRadius: 8,
              background: '#111113',
              border: '1px solid #26262A',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <Brain size={16} color="#30D158" />
          </div>
          <div>
            <div style={{ fontSize: 14, fontWeight: 600, color: '#F4F4F5' }}>
              Second Brain Memory
            </div>
            <div style={{ fontSize: 11, color: '#A1A1AA' }}>
              Automatically learns your stack, preferences, and context in the background.
            </div>
          </div>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <button
            onClick={() => setShowAddForm((prev) => !prev)}
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: 6,
              padding: '6px 12px',
              borderRadius: 8,
              background: '#FFFFFF',
              color: '#0A0A0B',
              border: 'none',
              fontSize: 12,
              fontWeight: 600,
              cursor: 'pointer',
            }}
          >
            <Plus size={13} />
            <span>Add Fact</span>
          </button>
          <button
            onClick={() => queryMemory(searchTerm, selectedTier === 'all' ? undefined : selectedTier)}
            style={{
              width: 30,
              height: 30,
              borderRadius: 8,
              background: '#111113',
              border: '1px solid #26262A',
              color: '#A1A1AA',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              cursor: 'pointer',
            }}
            title="Refresh Memory"
          >
            <RefreshCw size={13} />
          </button>
        </div>
      </div>

      {/* 3 Tier Summary Cards */}
      {deleteError && (
        <div
          style={{
            padding: '8px 12px',
            borderRadius: 8,
            background: 'rgba(255, 69, 58, 0.12)',
            border: '1px solid rgba(255, 69, 58, 0.35)',
            color: '#FF453A',
            fontSize: 12,
          }}
        >
          {deleteError}
        </div>
      )}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 8 }}>
        {(['long_term', 'project', 'short_term'] as const).map((tierKey) => {
          const meta = TIER_META[tierKey];
          const isSelected = selectedTier === tierKey;
          return (
            <button
              key={tierKey}
              onClick={() => setSelectedTier(isSelected ? 'all' : tierKey)}
              style={{
                padding: '10px 12px',
                borderRadius: 8,
                background: isSelected ? '#1E1E24' : '#111113',
                border: isSelected ? `1px solid ${meta.color}` : '1px solid #26262A',
                textAlign: 'left',
                cursor: 'pointer',
                display: 'flex',
                flexDirection: 'column',
                gap: 4,
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 12, fontWeight: 600, color: '#F4F4F5' }}>
                  {meta.icon}
                  <span>{meta.label}</span>
                </div>
                <span
                  style={{
                    fontSize: 11,
                    fontWeight: 700,
                    color: meta.color,
                    background: '#17171A',
                    padding: '1px 6px',
                    borderRadius: 4,
                    border: '1px solid #26262A',
                  }}
                >
                  {counts[tierKey]}
                </span>
              </div>
              <div style={{ fontSize: 10.5, color: '#6E6E73', lineHeight: 1.35 }}>
                {meta.desc}
              </div>
            </button>
          );
        })}
      </div>

      {/* Add Fact Form */}
      {showAddForm && (
        <form
          onSubmit={handleRecord}
          style={{
            background: '#111113',
            border: '1px solid #323238',
            borderRadius: 10,
            padding: 12,
            display: 'flex',
            flexDirection: 'column',
            gap: 10,
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            <span style={{ fontSize: 12, fontWeight: 600, color: '#F4F4F5' }}>Store New Memory Fact</span>
            <button
              type="button"
              onClick={() => setShowAddForm(false)}
              style={{ background: 'transparent', border: 'none', color: '#6E6E73', cursor: 'pointer' }}
            >
              <X size={14} />
            </button>
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 8 }}>
            <select
              value={newTier}
              onChange={(e) => setNewTier(e.target.value)}
              style={{
                height: 32,
                borderRadius: 6,
                background: '#0A0A0B',
                border: '1px solid #26262A',
                padding: '0 8px',
                color: '#F4F4F5',
                fontSize: 12,
              }}
            >
              <option value="project">Project Stack</option>
              <option value="long_term">User Preference</option>
              <option value="short_term">Active Session</option>
            </select>
            <input
              type="text"
              placeholder="Topic key (e.g. primary_db)"
              value={newKey}
              onChange={(e) => setNewKey(e.target.value)}
              required
              style={{
                height: 32,
                borderRadius: 6,
                background: '#0A0A0B',
                border: '1px solid #26262A',
                padding: '0 10px',
                color: '#F4F4F5',
                fontSize: 12,
              }}
            />
            <input
              type="text"
              placeholder="Tags (comma separated)"
              value={newTags}
              onChange={(e) => setNewTags(e.target.value)}
              style={{
                height: 32,
                borderRadius: 6,
                background: '#0A0A0B',
                border: '1px solid #26262A',
                padding: '0 10px',
                color: '#F4F4F5',
                fontSize: 12,
              }}
            />
          </div>
          <textarea
            placeholder="Fact content (e.g. We use FastAPI on port 8000 with SQLite local storage)..."
            value={newValue}
            onChange={(e) => setNewValue(e.target.value)}
            rows={2}
            required
            style={{
              borderRadius: 6,
              background: '#0A0A0B',
              border: '1px solid #26262A',
              padding: 8,
              color: '#F4F4F5',
              fontSize: 12,
              resize: 'vertical',
            }}
          />
          <button
            type="submit"
            style={{
              alignSelf: 'flex-end',
              padding: '6px 14px',
              borderRadius: 6,
              background: '#30D158',
              color: '#0A0A0B',
              border: 'none',
              fontSize: 12,
              fontWeight: 700,
              cursor: 'pointer',
            }}
          >
            Save Fact
          </button>
        </form>
      )}

      {/* Search & Filter Row */}
      <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
        <div style={{ position: 'relative', flex: 1 }}>
          <Search size={13} color="#6E6E73" style={{ position: 'absolute', left: 10, top: 10 }} />
          <input
            type="text"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="Search remembered facts, keys, or tags..."
            style={{
              width: '100%',
              height: 34,
              borderRadius: 8,
              background: '#0A0A0B',
              border: '1px solid #26262A',
              padding: '0 12px 0 30px',
              color: '#F4F4F5',
              fontSize: 12,
              outline: 'none',
            }}
          />
        </div>
        {selectedTier !== 'all' && (
          <button
            onClick={() => setSelectedTier('all')}
            style={{
              height: 34,
              padding: '0 12px',
              borderRadius: 8,
              background: '#111113',
              border: '1px solid #26262A',
              color: '#A1A1AA',
              fontSize: 12,
              cursor: 'pointer',
            }}
          >
            Show All
          </button>
        )}
      </div>

      {/* Stored Memory Entries */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: 8, maxHeight: 280, overflowY: 'auto' }}>
        {memoryItems.length === 0 ? (
          <div
            style={{
              padding: 20,
              borderRadius: 8,
              background: '#111113',
              border: '1px solid #26262A',
              textAlign: 'center',
              fontSize: 12,
              color: '#6E6E73',
            }}
          >
            No stored memories yet. Chat naturally with Johnny (e.g. &quot;My name is Anshu&quot; or &quot;We use Rust + Python&quot;) or click <strong style={{ color: '#A1A1AA' }}>Add Fact</strong> above.
          </div>
        ) : (
          memoryItems.map((item, idx) => {
            const meta = TIER_META[item.tier] || TIER_META.short_term;
            return (
              <div
                key={item.id || idx}
                style={{
                  padding: '10px 12px',
                  borderRadius: 8,
                  background: '#111113',
                  border: '1px solid #26262A',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 6,
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 6, minWidth: 0 }}>
                    {meta.icon}
                    <span style={{ fontSize: 12, fontWeight: 600, color: '#F4F4F5', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                      {item.key}
                    </span>
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexShrink: 0 }}>
                    <span
                      style={{
                        fontSize: 10,
                        fontWeight: 600,
                        textTransform: 'uppercase',
                        padding: '1px 6px',
                        borderRadius: 4,
                        background: '#17171A',
                        border: '1px solid #26262A',
                        color: meta.color,
                      }}
                    >
                      {meta.label}
                    </span>
                    {item.id && (
                      <button
                        onClick={() => item.id && handleDeleteItem(item.tier, item.id)}
                        style={{
                          background: 'transparent',
                          border: 'none',
                          color: '#6E6E73',
                          cursor: 'pointer',
                          padding: 2,
                          display: 'flex',
                        }}
                        title="Delete this memory entry"
                      >
                        <Trash2 size={13} />
                      </button>
                    )}
                  </div>
                </div>

                <div
                  style={{
                    fontSize: 12,
                    color: '#D4D4D8',
                    background: '#0A0A0B',
                    padding: '6px 8px',
                    borderRadius: 6,
                    border: '1px solid #26262A',
                    fontFamily: 'monospace',
                    whiteSpace: 'pre-wrap',
                  }}
                >
                  {typeof item.value === 'string' ? item.value : JSON.stringify(item.value)}
                </div>

                {item.tags && item.tags.length > 0 && (
                  <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                    <Tag size={11} color="#6E6E73" />
                    {item.tags.map((t, i) => (
                      <span
                        key={i}
                        style={{
                          fontSize: 10,
                          padding: '1px 6px',
                          borderRadius: 4,
                          background: '#17171A',
                          border: '1px solid #26262A',
                          color: '#A1A1AA',
                        }}
                      >
                        #{t}
                      </span>
                    ))}
                  </div>
                )}
              </div>
            );
          })
        )}
      </div>

      {/* Clear Tier */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <span style={{ fontSize: 11, color: '#6E6E73' }}>
          Injected automatically into Johnny&apos;s prompt context.
        </span>
        {selectedTier !== 'all' && (
          <button
            onClick={() => handleClearTier(selectedTier)}
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: 5,
              background: 'transparent',
              border: 'none',
              color: '#FF453A',
              fontSize: 11,
              fontWeight: 600,
              cursor: 'pointer',
            }}
          >
            <Trash2 size={12} />
            <span>Clear {TIER_META[selectedTier]?.label}</span>
          </button>
        )}
      </div>
    </div>
  );
};
