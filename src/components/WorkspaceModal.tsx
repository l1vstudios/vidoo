import React from 'react';
import { X, Check, LayoutGrid, Server, Shield, Sparkles } from 'lucide-react';

interface WorkspaceModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const WorkspaceModal: React.FC<WorkspaceModalProps> = ({
  isOpen,
  onClose,
}) => {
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
              Current Workspace: Pro Studio
            </p>
            <p className="text-xs text-[#6B7280]">
              Manage your active workspace nodes, local rendering cache, and AI
              model weights.
            </p>
          </div>

          <div className="space-y-3">
            <div className="flex items-center justify-between p-3 rounded-xl border border-[#E5E7EB] bg-[#F9F9F8]">
              <div className="flex items-center gap-3">
                <Server size={18} className="text-[#10B981]" />
                <div>
                  <p className="text-xs font-semibold text-[#171717]">
                    Local GPU Acceleration
                  </p>
                  <p className="text-[10px] text-[#6B7280]">
                    Metal / CUDA active for video rendering
                  </p>
                </div>
              </div>
              <span className="flex items-center gap-1 text-xs font-medium text-[#10B981] bg-[#ECFDF5] px-2 py-1 rounded-lg">
                <Check size={13} /> Active
              </span>
            </div>

            <div className="flex items-center justify-between p-3 rounded-xl border border-[#E5E7EB] bg-[#F9F9F8]">
              <div className="flex items-center gap-3">
                <Shield size={18} className="text-[#3B82F6]" />
                <div>
                  <p className="text-xs font-semibold text-[#171717]">
                    Secure Sandbox Isolation
                  </p>
                  <p className="text-[10px] text-[#6B7280]">
                    Strict agent execution boundaries
                  </p>
                </div>
              </div>
              <span className="flex items-center gap-1 text-xs font-medium text-[#3B82F6] bg-[#EFF6FF] px-2 py-1 rounded-lg">
                <Check size={13} /> Enabled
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
                    Intelligent multi-model fallback
                  </p>
                </div>
              </div>
              <span className="flex items-center gap-1 text-xs font-medium text-[#8B5CF6] bg-[#F5F3FF] px-2 py-1 rounded-lg">
                <Check size={13} /> Connected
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
            Save Changes
          </button>
        </div>
      </div>
    </div>
  );
};
