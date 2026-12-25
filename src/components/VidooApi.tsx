import React, { useEffect, useState } from 'react';
import { Box, Copy, CheckCircle2, Terminal, Globe, Wifi } from 'lucide-react';
import { API_BASE, api } from '../lib/api';

interface VidooApiProps {
  onOpenWorkspaceModal: () => void;
}

const endpoints = [
  { method: 'GET', path: '/health', desc: 'Status backend dan database vidoo' },
  {
    method: 'GET',
    path: '/config',
    desc: 'Konfigurasi OmniRoute tanpa menampilkan API key',
  },
  {
    method: 'PUT',
    path: '/config',
    desc: 'Simpan URL, key, dan model skrip OmniRoute',
  },
  {
    method: 'GET',
    path: '/config/models',
    desc: 'Daftar model dari endpoint OmniRoute',
  },
  {
    method: 'GET',
    path: '/workspaces',
    desc: 'Daftar workspace dari MySQL vidoo',
  },
  {
    method: 'GET',
    path: '/tasks',
    desc: 'Daftar recent task dari MySQL vidoo',
  },
  {
    method: 'POST',
    path: '/runs',
    desc: 'Susun episode dan storyboard SuperDirector',
  },
  {
    method: 'GET',
    path: '/runs/:id',
    desc: 'Ambil master karakter, episode, shot, dan aksi',
  },
  {
    method: 'PATCH',
    path: '/actions/:id',
    desc: 'Allow atau deny generasi gambar dan prompt manual',
  },
];

export const VidooApi: React.FC<VidooApiProps> = ({ onOpenWorkspaceModal }) => {
  const [status, setStatus] = useState('Memeriksa backend…');
  const [copied, setCopied] = useState(false);
  const check = () =>
    api<{ ok: boolean }>('/health')
      .then(() => setStatus('Backend dan MySQL vidoo terhubung.'))
      .catch((error) => setStatus(error.message));
  useEffect(() => {
    check();
  }, []);

  return (
    <main className="flex-1 h-screen bg-[#FFFFFF] flex flex-col relative overflow-hidden">
      <div className="h-14 px-6 flex items-center justify-between border-b border-[#ECECEC]/60 bg-white z-10 shrink-0">
        <h1 className="text-sm font-semibold text-[#171717]">Vidoo API</h1>
        <button
          onClick={onOpenWorkspaceModal}
          className="flex items-center gap-2 px-3 py-1.5 rounded-xl border border-[#E5E7EB] text-[#374151] hover:bg-[#F9F9F8] hover:border-[#D1D5DB] text-xs font-medium transition-all shadow-2xs"
        >
          <Box size={14} className="text-[#6B7280]" />
          Workspace
        </button>
      </div>
      <main className="flex-1 overflow-y-auto px-6 pt-6 pb-12 max-w-3xl mx-auto w-full space-y-6 [scrollbar-width:none] [-ms-overflow-style:none] [&::-webkit-scrollbar]:hidden flex flex-col justify-start">
        <div className="space-y-1 text-center">
          <h2 className="text-xl font-bold tracking-tight text-[#171717]">
            Vidoo API & Gateway Bridge
          </h2>
          <p className="text-xs text-[#6B7280]">
            Backend Bun lokal untuk storyboard, gambar Hermes, dan prompt
            OmniFlash manual.
          </p>
        </div>
        <div className="bg-white border border-[#E5E7EB] rounded-2xl p-6 shadow-xs space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-xs font-semibold uppercase tracking-wider">
              Local API URL
            </h3>
            <button
              onClick={check}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#171717] text-white text-xs"
            >
              <Wifi size={13} />
              Check Backend
            </button>
          </div>
          <div className="relative flex items-center">
            <input
              readOnly
              value={API_BASE}
              className="w-full bg-[#F9F9F8] border border-[#E5E7EB] rounded-xl px-3.5 py-2.5 text-xs font-mono pr-12"
            />
            <button
              onClick={async () => {
                await navigator.clipboard.writeText(API_BASE);
                setCopied(true);
              }}
              className="absolute right-3 text-[#6B7280]"
              title="Copy URL"
            >
              {copied ? <CheckCircle2 size={15} /> : <Copy size={15} />}
            </button>
          </div>
          <p className="text-[11px] text-[#6B7280]">{status}</p>
        </div>
        <div className="bg-white border border-[#E5E7EB] rounded-2xl p-6 shadow-xs space-y-4">
          <div className="flex items-center gap-2">
            <Globe size={16} />
            <h3 className="text-xs font-semibold uppercase tracking-wider">
              API Gateway Endpoints
            </h3>
          </div>
          <div className="space-y-2.5">
            {endpoints.map((ep) => (
              <div
                key={ep.path + ep.method}
                className="flex items-center justify-between p-3 rounded-xl border border-[#E5E7EB] bg-[#F9F9F8] gap-4"
              >
                <div className="flex items-center gap-3 overflow-hidden">
                  <span className="px-2 py-0.5 rounded bg-[#EFF6FF] text-[#3B82F6] text-[10px] font-bold">
                    {ep.method}
                  </span>
                  <div>
                    <p className="text-xs font-mono font-semibold">{ep.path}</p>
                    <p className="text-[11px] text-[#6B7280]">{ep.desc}</p>
                  </div>
                </div>
                <Terminal size={14} className="text-[#9CA3AF]" />
              </div>
            ))}
          </div>
        </div>
      </main>
    </main>
  );
};
