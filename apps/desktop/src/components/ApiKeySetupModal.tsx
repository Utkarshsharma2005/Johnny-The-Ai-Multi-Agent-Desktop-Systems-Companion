import React, { useState } from 'react';
import { KeyRound, ShieldCheck, AlertCircle, Eye, EyeOff, CheckCircle2, Loader2, Server } from 'lucide-react';

interface ApiKeySetupModalProps {
  isOpen: boolean;
  onConfigured: (models?: any[]) => void;
  onSkip: () => void;
}

const PROVIDER_PRESETS = [
  { name: 'NVIDIA NIM', baseUrl: 'https://integrate.api.nvidia.com/v1', placeholder: 'nvapi-...' },
  { name: 'OpenAI', baseUrl: 'https://api.openai.com/v1', placeholder: 'sk-...' },
  { name: 'OpenRouter', baseUrl: 'https://openrouter.ai/api/v1', placeholder: 'sk-or-v1-...' },
  { name: 'Custom', baseUrl: '', placeholder: 'Enter API key...' },
];

export const ApiKeySetupModal: React.FC<ApiKeySetupModalProps> = ({
  isOpen,
  onConfigured,
  onSkip,
}) => {
  const [providerName, setProviderName] = useState('NVIDIA NIM');
  const [baseUrl, setBaseUrl] = useState('https://integrate.api.nvidia.com/v1');
  const [apiKey, setApiKey] = useState('');
  const [showKey, setShowKey] = useState(false);
  const [isValidating, setIsValidating] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  if (!isOpen) return null;

  const handlePresetSelect = (preset: typeof PROVIDER_PRESETS[number]) => {
    setProviderName(preset.name);
    if (preset.baseUrl) setBaseUrl(preset.baseUrl);
    setErrorMsg(null);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!apiKey.trim() || !baseUrl.trim()) {
      setErrorMsg('Both API Key and Endpoint URL are required.');
      return;
    }

    setIsValidating(true);
    setErrorMsg(null);
    setSuccessMsg(null);
    let succeeded = false;
    try {
      const res = await fetch('http://127.0.0.1:8000/api/v1/credentials/configure', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          api_key: apiKey.trim(),
          base_url: baseUrl.trim(),
          provider_name: providerName.trim() || 'Custom Provider',
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.detail || `Validation failed (${res.status})`);
      }
      succeeded = true;
      setSuccessMsg(
        `Encrypted & verified! Discovered ${data.discovered_count || data.models?.length || 0} models for Juno Mix.`
      );
      // Keep button disabled for the full 900ms success delay
      setTimeout(() => {
        setIsValidating(false);
        onConfigured(data.models);
      }, 900);
    } catch (err: any) {
      setErrorMsg(err?.message || 'Failed to validate API key.');
      setIsValidating(false);
    }
  };

  const handleSkip = async () => {
    try {
      await fetch('http://127.0.0.1:8000/api/v1/credentials/skip', { method: 'POST' });
    } catch {}
    onSkip();
  };

  const activePreset = PROVIDER_PRESETS.find((p) => p.name === providerName) || PROVIDER_PRESETS[3];

  return (
    <div
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 99990,
        background: 'rgba(10, 10, 11, 0.88)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: 20,
      }}
    >
      <div
        style={{
          width: '100%',
          maxWidth: 480,
          background: '#111113',
          border: '1px solid #26262A',
          borderRadius: 14,
          padding: 24,
          color: '#F4F4F5',
          display: 'flex',
          flexDirection: 'column',
          gap: 16,
          boxShadow: '0 20px 50px rgba(0, 0, 0, 0.85)',
        }}
      >
        {/* Header */}
        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          <div
            style={{
              width: 40,
              height: 40,
              borderRadius: 10,
              background: '#17171A',
              border: '1px solid #26262A',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              flexShrink: 0,
            }}
          >
            <KeyRound size={20} color="#30D158" />
          </div>
          <div>
            <h2 style={{ margin: 0, fontSize: 16, fontWeight: 700, color: '#F4F4F5' }}>
              Connect Your AI Provider
            </h2>
            <p style={{ margin: '2px 0 0 0', fontSize: 12, color: '#A1A1AA' }}>
              Configure your API key once. Johnny auto-discovers models & adapts Juno Mix.
            </p>
          </div>
        </div>

        {/* Provider Presets */}
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 6 }}>
          {PROVIDER_PRESETS.map((preset) => {
            const active = providerName === preset.name;
            return (
              <button
                key={preset.name}
                type="button"
                onClick={() => handlePresetSelect(preset)}
                style={{
                  padding: '8px 6px',
                  borderRadius: 8,
                  background: active ? '#FFFFFF' : '#17171A',
                  color: active ? '#0A0A0B' : '#A1A1AA',
                  border: active ? '1px solid #FFFFFF' : '1px solid #26262A',
                  fontSize: 11,
                  fontWeight: active ? 700 : 500,
                  cursor: 'pointer',
                  transition: 'all 120ms ease',
                }}
              >
                {preset.name}
              </button>
            );
          })}
        </div>

        <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          {/* Endpoint URL */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
            <label style={{ fontSize: 11, fontWeight: 600, color: '#A1A1AA', display: 'flex', alignItems: 'center', gap: 6 }}>
              <Server size={12} /> API Base URL
            </label>
            <input
              type="url"
              value={baseUrl}
              onChange={(e) => setBaseUrl(e.target.value)}
              placeholder="https://integrate.api.nvidia.com/v1"
              required
              style={{
                height: 36,
                borderRadius: 8,
                background: '#0A0A0B',
                border: '1px solid #26262A',
                padding: '0 12px',
                color: '#F4F4F5',
                fontSize: 12,
                fontFamily: 'monospace',
                outline: 'none',
              }}
            />
          </div>

          {/* API Key */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
            <label style={{ fontSize: 11, fontWeight: 600, color: '#A1A1AA', display: 'flex', alignItems: 'center', gap: 6 }}>
              <KeyRound size={12} /> Secret API Key
            </label>
            <div style={{ position: 'relative', display: 'flex', alignItems: 'center' }}>
              <input
                type={showKey ? 'text' : 'password'}
                value={apiKey}
                onChange={(e) => setApiKey(e.target.value)}
                placeholder={activePreset.placeholder}
                required
                autoFocus
                style={{
                  width: '100%',
                  height: 38,
                  borderRadius: 8,
                  background: '#0A0A0B',
                  border: '1px solid #26262A',
                  padding: '0 38px 0 12px',
                  color: '#F4F4F5',
                  fontSize: 12,
                  fontFamily: 'monospace',
                  outline: 'none',
                }}
              />
              <button
                type="button"
                onClick={() => setShowKey((prev) => !prev)}
                style={{
                  position: 'absolute',
                  right: 8,
                  background: 'transparent',
                  border: 'none',
                  color: '#6E6E73',
                  cursor: 'pointer',
                  padding: 4,
                  display: 'flex',
                }}
                title={showKey ? 'Hide key' : 'Show key'}
              >
                {showKey ? <EyeOff size={15} /> : <Eye size={15} />}
              </button>
            </div>
          </div>

          {/* Security Notice */}
          <div
            style={{
              padding: '10px 12px',
              borderRadius: 8,
              background: '#17171A',
              border: '1px solid #26262A',
              display: 'flex',
              alignItems: 'flex-start',
              gap: 8,
              fontSize: 11,
              color: '#A1A1AA',
              lineHeight: 1.45,
            }}
          >
            <ShieldCheck size={15} color="#30D158" style={{ flexShrink: 0, marginTop: 1 }} />
            <span>
              Encrypted locally using <strong style={{ color: '#F4F4F5' }}>PBKDF2-HMAC-SHA256 + Encrypt-then-MAC</strong> (mode 0600).
              Never stored in plaintext or sent anywhere except your selected endpoint.
            </span>
          </div>

          {/* Error / Success feedback */}
          {errorMsg && (
            <div
              style={{
                padding: '8px 12px',
                borderRadius: 8,
                background: 'rgba(255, 69, 58, 0.12)',
                border: '1px solid rgba(255, 69, 58, 0.35)',
                color: '#FF453A',
                fontSize: 12,
                display: 'flex',
                alignItems: 'center',
                gap: 8,
              }}
            >
              <AlertCircle size={15} style={{ flexShrink: 0 }} />
              <span>{errorMsg}</span>
            </div>
          )}

          {successMsg && (
            <div
              style={{
                padding: '8px 12px',
                borderRadius: 8,
                background: 'rgba(48, 209, 88, 0.12)',
                border: '1px solid rgba(48, 209, 88, 0.35)',
                color: '#30D158',
                fontSize: 12,
                display: 'flex',
                alignItems: 'center',
                gap: 8,
              }}
            >
              <CheckCircle2 size={15} style={{ flexShrink: 0 }} />
              <span>{successMsg}</span>
            </div>
          )}

          {/* Action Buttons */}
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginTop: 4 }}>
            <button
              type="button"
              onClick={handleSkip}
              disabled={isValidating}
              style={{
                padding: '8px 12px',
                borderRadius: 8,
                background: 'transparent',
                border: '1px solid #26262A',
                color: '#A1A1AA',
                fontSize: 12,
                cursor: 'pointer',
              }}
            >
              Use Offline Demo
            </button>

            <button
              type="submit"
              disabled={isValidating || !apiKey.trim()}
              style={{
                padding: '8px 18px',
                borderRadius: 8,
                background: '#FFFFFF',
                color: '#0A0A0B',
                border: 'none',
                fontSize: 12,
                fontWeight: 700,
                display: 'flex',
                alignItems: 'center',
                gap: 8,
                cursor: isValidating || !apiKey.trim() ? 'not-allowed' : 'pointer',
                opacity: isValidating || !apiKey.trim() ? 0.5 : 1,
              }}
            >
              {isValidating && <Loader2 size={14} style={{ animation: 'spin 1s linear infinite' }} />}
              <span>{isValidating ? 'Verifying & Encrypting...' : 'Verify & Save Key'}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
