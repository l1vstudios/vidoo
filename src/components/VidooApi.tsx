import React, { useState } from 'react';
import {
  Box,
  Key,
  Copy,
  CheckCircle2,
  Eye,
  EyeOff,
  Terminal,
  Globe,
  Trash2,
} from 'lucide-react';

interface VidooApiProps {
  onOpenWorkspaceModal: () => void;
}

export const VidooApi: React.FC<VidooApiProps> = ({ onOpenWorkspaceModal }) => {
  const [apiKey, setApiKey] = useState('vdoo_live_8f7b2c19a4e36d80');
  const [showKey, setShowKey] = useState(false);
  const [copied, setCopied] = useState(false);
  const [isRevoked, setIsRevoked] = useState(false);

  const endpoints = [
    {
      method: 'POST',
      path: '/v1/scripting/generate',
      desc: 'Generate multi-turn AI video script and breakdown',
    },
    {
      method: 'POST',
      path: '/v1/storyboard/render',
      desc: 'Render multi-panel storyboard sequence and visuals',
    },
    {
      method: 'POST',
      path: '/v1/video/generate',
      desc: 'Synthesize cinematic video generation from prompts',
    },
    {
      method: 'GET',
      path: '/v1/workspaces',
      desc: 'List user active workspaces and task queues',
    },
  ];

  const handleGenerateKey = () => {
    const newKey =
      'vdoo_live_' +
      Math.random().toString(36).substring(2) +
      Date.now().toString(36);
    setApiKey(newKey);
    setIsRevoked(false);
  };

  const handleRevokeKey = () => {
    setApiKey('vdoo_live_revoked_************************');
    setIsRevoked(true);
  };

  const handleCopy = () => {
    if (isRevoked) return;
    navigator.clipboard.writeText(apiKey);
    setCopied(true);
    setTimeout(() => setCopied(false), 2500);
  };

  return (
    <main className="flex-1 h-screen bg-[#FFFFFF] flex flex-col relative overflow-hidden">
      {/* Top Bar */}
      <div className="h-14 px-6 flex items-center justify-between border-b border-[#ECECEC]/60 bg-white z-10 shrink-0">
        <h1 className="text-sm font-semibold text-[#171717]">Vidoo API</h1>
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
      <main className="flex-1 overflow-y-auto px-6 pt-6 pb-12 max-w-3xl mx-auto w-full space-y-6 [scrollbar-width:none] [-ms-overflow-style:none] [&::-webkit-scrollbar]:hidden flex flex-col justify-start">
        <div className="space-y-1 text-center">
          <h2 className="text-xl font-bold tracking-tight text-[#171717]">
            Vidoo API & Gateway Bridge
          </h2>
          <p className="text-xs text-[#6B7280]">
            Generate keys and integrate external applications directly into
            Vidoo's AI rendering pipeline.
          </p>
        </div>

        {/* API Key Card */}
        <div className="bg-white border border-[#E5E7EB] rounded-2xl p-6 shadow-xs space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Key size={16} className="text-[#171717]" />
              <h3 className="text-xs font-semibold uppercase tracking-wider text-[#171717]">
                Secret API Key
              </h3>
            </div>
            <div className="flex items-center gap-2">
              <button
                onClick={handleGenerateKey}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#171717] text-white text-xs font-medium hover:bg-black transition-all shadow-2xs"
              >
                <Key size={13} />
                <span>Generate New Key</span>
              </button>
              <button
                onClick={handleRevokeKey}
                disabled={isRevoked}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl border text-xs font-medium transition-all shadow-2xs ${
                  isRevoked
                    ? 'border-[#E5E7EB] text-[#9CA3AF] bg-[#F9F9F8] cursor-not-allowed'
                    : 'border-[#FCA5A5] text-[#DC2626] bg-[#FEF2F2] hover:bg-[#FEE2E2]'
                }`}
              >
                <Trash2 size={13} />
                <span>{isRevoked ? 'Revoked' : 'Revoke Key'}</span>
              </button>
            </div>
          </div>

          <div className="relative flex items-center">
            <input
              type={showKey && !isRevoked ? 'text' : 'password'}
              readOnly
              value={apiKey}
              className="w-full bg-[#F9F9F8] border border-[#E5E7EB] rounded-xl px-3.5 py-2.5 text-xs font-mono font-medium text-[#171717] focus:outline-none pr-20"
            />
            <div className="absolute right-2 flex items-center gap-1">
              {!isRevoked && (
                <button
                  type="button"
                  onClick={() => setShowKey(!showKey)}
                  className="p-1.5 rounded-lg text-[#9CA3AF] hover:text-[#171717] hover:bg-[#EAEAE8] transition-colors"
                  title={showKey ? 'Hide Key' : 'Show Key'}
                >
                  {showKey ? <EyeOff size={15} /> : <Eye size={15} />}
                </button>
              )}
              <button
                type="button"
                onClick={handleCopy}
                disabled={isRevoked}
                className="p-1.5 rounded-lg text-[#9CA3AF] hover:text-[#171717] hover:bg-[#EAEAE8] transition-colors"
                title="Copy Key"
              >
                {copied ? (
                  <CheckCircle2 size={15} className="text-[#10B981]" />
                ) : (
                  <Copy size={15} />
                )}
              </button>
            </div>
          </div>
          <p className="text-[11px] text-[#6B7280]">
            Keep your API key secure. Do not share it in public repositories or
            client-side code.
          </p>
        </div>

        {/* Endpoints Mock List Card */}
        <div className="bg-white border border-[#E5E7EB] rounded-2xl p-6 shadow-xs space-y-4">
          <div className="flex items-center gap-2">
            <Globe size={16} className="text-[#171717]" />
            <h3 className="text-xs font-semibold uppercase tracking-wider text-[#171717]">
              API Gateway Endpoints
            </h3>
          </div>

          <div className="space-y-2.5">
            {endpoints.map((ep, idx) => (
              <div
                key={idx}
                className="flex items-center justify-between p-3 rounded-xl border border-[#E5E7EB] bg-[#F9F9F8] gap-4"
              >
                <div className="flex items-center gap-3 overflow-hidden">
                  <span
                    className={`px-2 py-0.5 rounded text-[10px] font-bold tracking-wider shrink-0 ${
                      ep.method === 'POST'
                        ? 'bg-[#EFF6FF] text-[#3B82F6]'
                        : 'bg-[#ECFDF5] text-[#10B981]'
                    }`}
                  >
                    {ep.method}
                  </span>
                  <div className="overflow-hidden">
                    <p className="text-xs font-mono font-semibold text-[#171717] truncate">
                      {ep.path}
                    </p>
                    <p className="text-[11px] text-[#6B7280] truncate">
                      {ep.desc}
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-1.5 shrink-0 text-[#9CA3AF]">
                  <Terminal size={14} />
                </div>
              </div>
            ))}
          </div>
        </div>
      </main>
    </main>
  );
};
