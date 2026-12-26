import React, { useEffect, useState } from 'react';
import {
  Box,
  FileText,
  Image as ImageIcon,
  Video,
  Puzzle,
  ChevronDown,
} from 'lucide-react';
import { api, ConfigRow } from '../lib/api';

const engineSelectClass = 'w-full appearance-none bg-[#F9F9F8] border border-[#E5E7EB] rounded-xl pl-4 pr-12 py-2.5 text-xs font-medium text-[#171717] focus:outline-none focus:border-[#9CA3AF]';
const engineChevronClass = 'absolute right-5 top-1/2 -translate-y-1/2 pointer-events-none text-[#6B7280]';

interface PickYourEngineProps {
  onOpenWorkspaceModal: () => void;
}

export const PickYourEngine: React.FC<PickYourEngineProps> = ({
  onOpenWorkspaceModal,
}) => {
  const [model, setModel] = useState('antigravity/gemini-3-flash');
  const [baseUrl, setBaseUrl] = useState('');
  const [imageEngine, setImageEngine] = useState<'hermes'|'omp-google-flow'>('omp-google-flow');
  const [models, setModels] = useState<string[]>([]);
  const [message, setMessage] = useState('');

  useEffect(() => {
    api<ConfigRow>('/config')
      .then((config) => {
        setModel(config.scriptingModel);
        setBaseUrl(config.baseUrl);
        setImageEngine(config.imageEngine === 'hermes' ? 'hermes' : 'omp-google-flow');
        if (config.hasKey && config.baseUrl)
          api<{ models: string[] }>('/config/models')
            .then((result) => setModels(result.models))
            .catch(() => undefined);
      })
      .catch((error) => setMessage(error.message));
  }, []);

  const save = async () => {
    try {
      await api('/config', {
        method: 'PUT',
        body: JSON.stringify({ baseUrl, scriptingModel: model, imageEngine }),
      });
      setMessage('Engine tersimpan.');
    } catch (error) {
      setMessage(
        error instanceof Error ? error.message : 'Gagal menyimpan engine.',
      );
    }
  };

  return (
    <main className="flex-1 h-screen bg-[#FFFFFF] flex flex-col relative overflow-hidden">
      <div className="h-14 px-6 flex items-center justify-between border-b border-[#ECECEC]/60 bg-white z-10 shrink-0">
        <h1 className="text-sm font-semibold text-[#171717]">
          Pick Your Engine
        </h1>
        <button
          onClick={onOpenWorkspaceModal}
          className="flex items-center gap-2 px-3 py-1.5 rounded-xl border border-[#E5E7EB] text-[#374151] hover:bg-[#F9F9F8] hover:border-[#D1D5DB] text-xs font-medium transition-all shadow-2xs"
          title="Open Workspace Settings"
        >
          <Box size={14} className="text-[#6B7280]" />
          <span>Workspace</span>
        </button>
      </div>
      <main className="flex-1 overflow-y-auto px-6 pt-6 pb-12 max-w-2xl mx-auto w-full space-y-5 [scrollbar-width:none] [-ms-overflow-style:none] [&::-webkit-scrollbar]:hidden flex flex-col justify-start">
        <div className="space-y-1 text-center">
          <h2 className="text-xl font-bold tracking-tight text-[#171717]">
            Pipeline Provider Selection
          </h2>
          <p className="text-xs text-[#6B7280]">
            Pilih model skrip OmniRoute, provider gambar, dan prompt
            video OmniFlash manual.
          </p>
        </div>
        <div className="bg-white border border-[#E5E7EB] rounded-2xl p-6 shadow-xs space-y-5">
          <div className="space-y-1.5">
            <label className="flex items-center gap-2 text-xs font-semibold text-[#171717]">
              <FileText size={15} className="text-blue-600" />
              Scripting & Storytelling Engine
            </label>
            <div className="relative">
              <select
                value={model}
                onChange={(e) => setModel(e.target.value)}
                className={engineSelectClass}
              >
                {[...new Set([model, ...models])].filter(Boolean).map((id) => (
                  <option key={id} value={id}>
                    {id}
                  </option>
                ))}
              </select>
              <ChevronDown
                size={15}
                className={engineChevronClass}
                aria-hidden="true"
              />
            </div>
            <p className="text-[11px] text-[#6B7280]">
              Daftar model diambil dari endpoint OmniRoute.
            </p>
          </div>
          <div className="space-y-1.5">
            <label className="flex items-center gap-2 text-xs font-semibold text-[#171717]">
              <ImageIcon size={15} className="text-emerald-600" />
              Image Generation Engine
            </label>
            <div className="relative">
              <select
                value={imageEngine}
                onChange={(event) => setImageEngine(event.target.value as 'hermes' | 'omp-google-flow')}
                className={engineSelectClass}
              >
                <option value="omp-google-flow">Flow Agent · Google Flow via CDP</option>
                <option value="hermes">ChatGPT via Hermes</option>
              </select>
              <ChevronDown size={15} className={engineChevronClass} aria-hidden="true" />
            </div>
            <p className="text-[11px] text-[#6B7280]">Dipakai saat job gambar master dan storyboard dikirim.</p>
          </div>
          <div className="space-y-1.5">
            <label className="flex items-center gap-2 text-xs font-semibold text-[#171717]">
              <Video size={15} className="text-rose-600" />
              Video Rendering Engine
            </label>
            <div className="w-full bg-[#F9F9F8] border border-[#E5E7EB] rounded-xl px-3 py-2.5 text-xs font-medium">
              OmniFlash · prompt manual copy
            </div>
          </div>
          <div className="flex items-center justify-between pt-3 border-t border-[#F3F4F6] mt-2">
            <span className="text-[11px] text-[#6B7280]">{message}</span>
            <button
              onClick={save}
              className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#171717] text-white text-xs font-medium hover:bg-black transition-all shadow-2xs"
            >
              <Puzzle size={14} />
              Save Config
            </button>
          </div>
        </div>
      </main>
    </main>
  );
};
