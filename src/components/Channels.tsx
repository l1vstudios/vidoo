import React, { useEffect, useState } from 'react';
import { Box, Key, Globe, CheckCircle2, Eye, EyeOff, Wifi } from 'lucide-react';
import { api, ConfigRow } from '../lib/api';

interface ChannelsProps {
  onOpenWorkspaceModal: () => void;
}

export const Channels: React.FC<ChannelsProps> = ({ onOpenWorkspaceModal }) => {
  const [apiKey, setApiKey] = useState('');
  const [localUrl, setLocalUrl] = useState('');
  const [scriptingModel, setScriptingModel] = useState(
    'antigravity/gemini-3-flash',
  );
  const [hasKey, setHasKey] = useState(false);
  const [showApiKey, setShowApiKey] = useState(false);
  const [isSaved, setIsSaved] = useState(false);
  const [connectionStatus, setConnectionStatus] = useState<string | null>(null);

  useEffect(() => {
    api<ConfigRow>('/config')
      .then((config) => {
        setLocalUrl(config.baseUrl);
        setScriptingModel(config.scriptingModel);
        setHasKey(config.hasKey);
        if (config.hasKey)
          api<{ apiKey: string }>('/config/key')
            .then((result) => setApiKey(result.apiKey))
            .catch((error) => setConnectionStatus(error.message));
      })
      .catch((error) => setConnectionStatus(error.message));
  }, []);

  const handleSave = async () => {
    try {
      await api('/config', {
        method: 'PUT',
        body: JSON.stringify({ baseUrl: localUrl, apiKey, scriptingModel }),
      });
      setHasKey(Boolean(apiKey || hasKey));
      setIsSaved(true);
      setConnectionStatus(null);
      setTimeout(() => setIsSaved(false), 3000);
    } catch (error) {
      setConnectionStatus(
        error instanceof Error ? error.message : 'Gagal menyimpan key.',
      );
    }
  };

  const handleCheckConnection = async () => {
    setConnectionStatus('Connecting...');
    try {
      await api('/config/test', {
        method: 'POST',
        body: JSON.stringify({ baseUrl: localUrl, apiKey }),
      });
      setConnectionStatus('Connected Successfully!');
    } catch (error) {
      setConnectionStatus(
        error instanceof Error ? error.message : 'Koneksi gagal.',
      );
    }
  };

  return (
    <main className="flex-1 h-screen bg-[#FFFFFF] flex flex-col relative overflow-hidden">
      {/* Top Bar */}
      <div className="h-14 px-6 flex items-center justify-between border-b border-[#ECECEC]/60 bg-white z-10 shrink-0">
        <h1 className="text-sm font-semibold text-[#171717]">API Key</h1>
        <button
          onClick={onOpenWorkspaceModal}
          className="flex items-center gap-2 px-3 py-1.5 rounded-xl border border-[#E5E7EB] text-[#374151] hover:bg-[#F9F9F8] hover:border-[#D1D5DB] text-xs font-medium transition-all shadow-2xs"
          title="Open Workspace Settings"
        >
          <Box size={14} className="text-[#6B7280]" />
          <span>Workspace</span>
        </button>
      </div>

      {/* Content Area */}
      <main className="flex-1 overflow-y-auto px-6 pt-6 pb-12 max-w-2xl mx-auto w-full space-y-5 [scrollbar-width:none] [-ms-overflow-style:none] [&::-webkit-scrollbar]:hidden flex flex-col justify-start">
        <div className="space-y-1 text-center">
          <h2 className="text-xl font-bold tracking-tight text-[#171717]">
            API Key Configuration
          </h2>
          <p className="text-xs text-[#6B7280]">
            Configure your OmniRoute gateway and API key to route AI requests
            securely.
          </p>
        </div>

        {/* Single Compact Card */}
        <div className="bg-white border border-[#E5E7EB] rounded-2xl p-6 shadow-xs space-y-5">
          {/* API Key */}
          <div className="space-y-1.5">
            <label className="flex items-center gap-2 text-xs font-semibold text-[#171717]">
              <Key size={15} className="text-amber-600" />
              <span>OmniRoute API Key {hasKey ? '· tersimpan' : ''}</span>
            </label>
            <div className="relative">
              <input
                type={showApiKey ? 'text' : 'password'}
                value={apiKey}
                onChange={(e) => setApiKey(e.target.value)}
                placeholder="omr_live_..."
                className="w-full bg-[#F9F9F8] border border-[#E5E7EB] rounded-xl px-3.5 py-2.5 text-xs font-medium text-[#171717] focus:outline-none focus:border-[#9CA3AF] transition-all pr-10"
              />
              <button
                type="button"
                onClick={() => setShowApiKey(!showApiKey)}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-[#9CA3AF] hover:text-[#171717] transition-colors"
                title={showApiKey ? 'Hide API Key' : 'Show API Key'}
              >
                {showApiKey ? <EyeOff size={16} /> : <Eye size={16} />}
              </button>
            </div>
          </div>

          {/* Local URL */}
          <div className="space-y-1.5">
            <label className="flex items-center gap-2 text-xs font-semibold text-[#171717]">
              <Globe size={15} className="text-indigo-600" />
              <span>OmniRoute Gateway URL</span>
            </label>
            <input
              type="text"
              value={localUrl}
              onChange={(e) => setLocalUrl(e.target.value)}
              placeholder="http://localhost:4000/v1"
              className="w-full bg-[#F9F9F8] border border-[#E5E7EB] rounded-xl px-3.5 py-2.5 text-xs font-medium text-[#171717] focus:outline-none focus:border-[#9CA3AF] transition-all"
            />
          </div>

          {/* Save Bar & Check Connection */}
          <div className="flex items-center justify-between pt-3 border-t border-[#F3F4F6] mt-2">
            <div className="flex items-center gap-2">
              <button
                onClick={handleCheckConnection}
                className="flex items-center gap-1.5 px-3 py-2 rounded-xl border border-[#E5E7EB] text-xs font-medium text-[#374151] hover:bg-[#F9F9F8] hover:border-[#D1D5DB] transition-all shadow-2xs"
              >
                <Wifi size={13} className="text-[#3B82F6]" />
                <span>Check Connection</span>
              </button>
              {connectionStatus && (
                <span
                  className={`text-[11px] font-medium ${connectionStatus === 'Connected Successfully!' ? 'text-[#047857]' : 'text-[#DC2626]'}`}
                >
                  {connectionStatus}
                </span>
              )}
            </div>

            <button
              onClick={handleSave}
              className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#171717] text-white text-xs font-medium hover:bg-black transition-all shadow-2xs"
            >
              {isSaved ? (
                <CheckCircle2 size={14} className="text-[#10B981]" />
              ) : (
                <Key size={14} />
              )}
              <span>{isSaved ? 'Saved' : 'Save Key'}</span>
            </button>
          </div>
        </div>
      </main>
    </main>
  );
};
