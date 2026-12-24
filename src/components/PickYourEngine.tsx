import React, { useState } from 'react';
import {
  Box,
  FileText,
  Image as ImageIcon,
  Video,
  ChevronDown,
  Puzzle,
} from 'lucide-react';

interface EngineConfig {
  scripting: string;
  image: string;
  video: string;
}

interface PickYourEngineProps {
  onOpenWorkspaceModal: () => void;
}

export const PickYourEngine: React.FC<PickYourEngineProps> = ({
  onOpenWorkspaceModal,
}) => {
  const [config, setConfig] = useState<EngineConfig>({
    scripting: 'Claude 3.5 Sonnet',
    image: 'Midjourney v6',
    video: 'Minimax / Hailuo AI',
  });

  const providers = {
    scripting: [
      {
        name: 'Claude 3.5 Sonnet',
        desc: 'Advanced reasoning and scriptwriting',
      },
      {
        name: 'Gemini 3 Flash',
        desc: 'Fast narrative structure and multi-turn speed',
      },
      { name: 'GPT-4o', desc: 'Robust dialogue and creative brainstorming' },
    ],
    image: [
      {
        name: 'Midjourney v6',
        desc: 'Photorealistic and cinematic concept art',
      },
      { name: 'DALL-E 3', desc: 'Precise prompt adherence and illustration' },
      { name: 'Stable Diffusion XL', desc: 'Custom stylized generations' },
    ],
    video: [
      {
        name: 'Minimax / Hailuo AI',
        desc: 'Cinematic motion and realistic physics',
      },
      {
        name: 'Runway Gen-3 Alpha',
        desc: 'High motion control and camera dynamics',
      },
      {
        name: 'Luma Dream Machine',
        desc: 'Fluid camera movement and lighting',
      },
    ],
  };

  return (
    <main className="flex-1 h-screen bg-[#FFFFFF] flex flex-col relative overflow-hidden">
      {/* Top Bar */}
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

      {/* Content Area - shifted upwards with pt-6 */}
      <main className="flex-1 overflow-y-auto px-6 pt-6 pb-12 max-w-2xl mx-auto w-full space-y-5 [scrollbar-width:none] [-ms-overflow-style:none] [&::-webkit-scrollbar]:hidden flex flex-col justify-start">
        <div className="space-y-1 text-center">
          <h2 className="text-xl font-bold tracking-tight text-[#171717]">
            Pipeline Provider Selection
          </h2>
          <p className="text-xs text-[#6B7280]">
            Configure your preferred AI engines for scripting, image generation,
            and video rendering.
          </p>
        </div>

        {/* Single Compact Card */}
        <div className="bg-white border border-[#E5E7EB] rounded-2xl p-6 shadow-xs space-y-5">
          {/* Scripting Provider */}
          <div className="space-y-1.5">
            <label className="flex items-center gap-2 text-xs font-semibold text-[#171717]">
              <FileText size={15} className="text-blue-600" />
              <span>Scripting & Storytelling Engine</span>
            </label>
            <div className="relative">
              <select
                value={config.scripting}
                onChange={(e) =>
                  setConfig((prev) => ({ ...prev, scripting: e.target.value }))
                }
                className="w-full appearance-none bg-[#F9F9F8] border border-[#E5E7EB] rounded-xl px-3 py-2.5 text-xs font-medium text-[#171717] focus:outline-none focus:border-[#9CA3AF] transition-all pr-8"
              >
                {providers.scripting.map((item) => (
                  <option key={item.name} value={item.name}>
                    {item.name} — {item.desc}
                  </option>
                ))}
              </select>
              <ChevronDown
                size={14}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-[#9CA3AF] pointer-events-none"
              />
            </div>
          </div>

          {/* Image Provider */}
          <div className="space-y-1.5">
            <label className="flex items-center gap-2 text-xs font-semibold text-[#171717]">
              <ImageIcon size={15} className="text-emerald-600" />
              <span>Image Generation Engine</span>
            </label>
            <div className="relative">
              <select
                value={config.image}
                onChange={(e) =>
                  setConfig((prev) => ({ ...prev, image: e.target.value }))
                }
                className="w-full appearance-none bg-[#F9F9F8] border border-[#E5E7EB] rounded-xl px-3 py-2.5 text-xs font-medium text-[#171717] focus:outline-none focus:border-[#9CA3AF] transition-all pr-8"
              >
                {providers.image.map((item) => (
                  <option key={item.name} value={item.name}>
                    {item.name} — {item.desc}
                  </option>
                ))}
              </select>
              <ChevronDown
                size={14}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-[#9CA3AF] pointer-events-none"
              />
            </div>
          </div>

          {/* Video Provider */}
          <div className="space-y-1.5">
            <label className="flex items-center gap-2 text-xs font-semibold text-[#171717]">
              <Video size={15} className="text-rose-600" />
              <span>Video Rendering Engine</span>
            </label>
            <div className="relative">
              <select
                value={config.video}
                onChange={(e) =>
                  setConfig((prev) => ({ ...prev, video: e.target.value }))
                }
                className="w-full appearance-none bg-[#F9F9F8] border border-[#E5E7EB] rounded-xl px-3 py-2.5 text-xs font-medium text-[#171717] focus:outline-none focus:border-[#9CA3AF] transition-all pr-8"
              >
                {providers.video.map((item) => (
                  <option key={item.name} value={item.name}>
                    {item.name} — {item.desc}
                  </option>
                ))}
              </select>
              <ChevronDown
                size={14}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-[#9CA3AF] pointer-events-none"
              />
            </div>
          </div>

          {/* Save Bar inside card */}
          <div className="flex items-center justify-end pt-3 border-t border-[#F3F4F6] mt-2">
            <button
              onClick={() => alert('Engine configurations saved successfully!')}
              className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#171717] text-white text-xs font-medium hover:bg-black transition-all shadow-2xs"
            >
              <Puzzle size={14} />
              <span>Save Config</span>
            </button>
          </div>
        </div>
      </main>
    </main>
  );
};
