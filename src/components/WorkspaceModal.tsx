import React, { useEffect, useState } from 'react';
import { X, Check, LayoutGrid, Server, Shield, Sparkles } from 'lucide-react';
import { api } from '../lib/api';

interface WorkspaceModalProps {
  isOpen: boolean;
  onClose: () => void;
  workspaceName: string | null;
}

export const WorkspaceModal: React.FC<WorkspaceModalProps> = ({
  isOpen,
  onClose,
  workspaceName,
}) => {
  const [databaseReady, setDatabaseReady] = useState(false);
  const [gatewayReady, setGatewayReady] = useState(false);
  useEffect(() => {
    if (!isOpen) return;
    api('/health')
      .then(() => setDatabaseReady(true))
      .catch(() => setDatabaseReady(false));
    api('/config/test', { method: 'POST', body: '{}' })
      .then(() => setGatewayReady(true))
      .catch(() => setGatewayReady(false));
  }, [isOpen]);
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 bg-black/40 backdrop-blur-xs flex items-center justify-center z-50 p-4 select-none">
      <div className="bg-white rounded-2xl shadow-xl w-full max-w-lg border border-[#E5E7EB] overflow-hidden animate-in fade-in zoom-in-95 duration-200">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-[#E5E7EB]">
          <div className="flex items-center gap-2.5">
            <LayoutGrid size={18} className="text-[#171717]" />
            <h2 className="text-base font-semibold text-[#171717]">
              Vidoo Workspace Settings
            </h2>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-[#6B7280] hover:bg-[#F3F4F6] hover:text-[#171717] transition-colors"
          >
            <X size={18} />
          </button>
        </div>

        {/* Content */}
        <div className="p-6 space-y-5">
          <div className="space-y-1">
            <p className="text-sm font-semibold text-[#171717]">
              Current Workspace: {workspaceName || 'Belum ada workspace'}
            </p>
            <p className="text-xs text-[#6B7280]">
              Workspace, task, dan hasil storyboard tersimpan di MySQL vidoo.
            </p>
          </div>

          <div className="space-y-3">
            <div className="flex items-center justify-between p-3 rounded-xl border border-[#E5E7EB] bg-[#F9F9F8]">
              <div className="flex items-center gap-3">
                <Server size={18} className="text-[#10B981]" />
                <div>
                  <p className="text-xs font-semibold text-[#171717]">
                    MySQL vidoo
                  </p>
                  <p className="text-[10px] text-[#6B7280]">
                    Data workspace dan task
                  </p>
                </div>
              </div>
              <span
                className={`flex items-center gap-1 text-xs font-medium px-2 py-1 rounded-lg ${databaseReady ? 'text-[#10B981] bg-[#ECFDF5]' : 'text-[#DC2626] bg-[#FEF2F2]'}`}
              >
                <Check size={13} /> {databaseReady ? 'Connected' : 'Offline'}
              </span>
            </div>

            <div className="flex items-center justify-between p-3 rounded-xl border border-[#E5E7EB] bg-[#F9F9F8]">
              <div className="flex items-center gap-3">
                <Shield size={18} className="text-[#3B82F6]" />
                <div>
                  <p className="text-xs font-semibold text-[#171717]">
                    ChatGPT via Hermes
                  </p>
                  <p className="text-[10px] text-[#6B7280]">
                    Gambar master dan storyboard setelah Allow
                  </p>
                </div>
              </div>
              <span className="flex items-center gap-1 text-xs font-medium text-[#3B82F6] bg-[#EFF6FF] px-2 py-1 rounded-lg">
                <Check size={13} /> Manual approval
              </span>
            </div>

            <div className="flex items-center justify-between p-3 rounded-xl border border-[#E5E7EB] bg-[#F9F9F8]">
              <div className="flex items-center gap-3">
                <Sparkles size={18} className="text-[#8B5CF6]" />
                <div>
                  <p className="text-xs font-semibold text-[#171717]">
                    OmniRoute Gateway
                  </p>
                  <p className="text-[10px] text-[#6B7280]">
                    Scripting melalui API key tersimpan
                  </p>
                </div>
              </div>
              <span
                className={`flex items-center gap-1 text-xs font-medium px-2 py-1 rounded-lg ${gatewayReady ? 'text-[#8B5CF6] bg-[#F5F3FF]' : 'text-[#DC2626] bg-[#FEF2F2]'}`}
              >
                <Check size={13} /> {gatewayReady ? 'Connected' : 'Offline'}
              </span>
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="flex items-center justify-end px-6 py-3.5 bg-[#F9F9F8] border-t border-[#E5E7EB]">
          <button
            onClick={onClose}
            className="px-4 py-2 rounded-xl bg-[#171717] text-white text-xs font-medium hover:bg-black transition-all shadow-xs"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
};
