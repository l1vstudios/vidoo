import React, { useState, useRef, useEffect } from 'react';
import {
  Box,
  ChevronDown,
  Paperclip,
  ArrowDown,
  ArrowUp,
  Sparkles,
  Bot,
} from 'lucide-react';
import { ModelItem } from '../types';
import { exampleCardsData } from '../data/mockData';
import { ExampleCards } from './ExampleCards';
import { RunResult } from './RunResult';
import { api, RunRow } from '../lib/api';

interface MainAreaProps {
  onOpenWorkspaceModal: () => void;
  onSubmitPrompt: (
    prompt: string,
    model: string,
    runId: string,
    taskId: string,
  ) => void;
  activeRunId: string | null;
  draftTaskId: string | null;
  workspaceId: string | null;
}

const directorStyles = [
  ['commercial-hooks', 'Commercial Hooks'],
  ['emotional-realism', 'Emotional Realism'],
  ['cinematography', 'Cinematography'],
  ['staging-tension', 'Staging & Tension'],
  ['mood-longing', 'Mood & Longing'],
  ['comedy-beats', 'Comedy Beats'],
  ['black-comedy', 'Black Comedy'],
  ['fantasy-action', 'Fantasy Action'],
  ['visual-ritual', 'Visual Ritual'],
];

export const VidooLogo: React.FC<{ className?: string }> = ({
  className = 'h-20 sm:h-24 md:h-28 w-auto mx-auto',
}) => {
  return (
    <div
      className={`relative inline-flex items-center select-none py-2 px-1 ${className}`}
    >
      {/* Script Text using clean Google Font / system cursive styling */}
      <span
        className="font-black italic text-6xl sm:text-7xl md:text-8xl tracking-tighter text-[#171717] leading-none"
        style={{
          fontFamily:
            "'Brush Script MT', 'Lucida Handwriting', 'Comic Sans MS', cursive, sans-serif",
        }}
      >
        Vid<span className="relative inline-block text-transparent">oo</span>
      </span>
      {/* Cartoon Eyes Overlay inside the 'oo' */}
      <div className="absolute right-[0.42em] bottom-[0.25em] flex items-center gap-1.5 sm:gap-2 pointer-events-none">
        {/* First Eye */}
        <div className="w-5 h-5 sm:w-6 sm:h-6 md:w-7 md:h-7 bg-white rounded-full border-2 border-[#171717] flex items-center justify-center shadow-xs overflow-hidden">
          <div className="w-2 h-2 sm:w-2.5 sm:h-2.5 md:w-3 md:h-3 bg-[#171717] rounded-full translate-x-0.5 -translate-y-0.5" />
        </div>
        {/* Second Eye */}
        <div className="w-5 h-5 sm:w-6 sm:h-6 md:w-7 md:h-7 bg-white rounded-full border-2 border-[#171717] flex items-center justify-center shadow-xs overflow-hidden">
          <div className="w-2 h-2 sm:w-2.5 sm:h-2.5 md:w-3 md:h-3 bg-[#171717] rounded-full translate-x-0.5 -translate-y-0.5" />
        </div>
      </div>
    </div>
  );
};

export const MainArea: React.FC<MainAreaProps> = ({
  onOpenWorkspaceModal,
  onSubmitPrompt,
  activeRunId,
  draftTaskId,
  workspaceId,
}) => {
  const [promptText, setPromptText] = useState('');
  const [selectedModel, setSelectedModel] = useState('Storyboard');
  const [isModelDropdownOpen, setIsModelDropdownOpen] = useState(false);
  const [isSkillDropdownOpen, setIsSkillDropdownOpen] = useState(false);
  const [selectedSkills, setSelectedSkills] = useState<string[]>([]);
  const [episodeCount, setEpisodeCount] = useState(1);
  const [run, setRun] = useState<RunRow | null>(null);
  const [error, setError] = useState('');
  const [sending, setSending] = useState(false);
  const [showJumpToBottom, setShowJumpToBottom] = useState(false);
  const [jumpBottom, setJumpBottom] = useState(160);

  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const resultScrollRef = useRef<HTMLDivElement>(null);
  const composerRef = useRef<HTMLDivElement>(null);

  const models: ModelItem[] = [
    { id: 'storyboard', name: 'Storyboard', provider: 'Vidoo AI' },
    { id: 'chat', name: 'Brainstorming Chat', provider: 'General LLM' },
  ];
  const [chatMessages, setChatMessages] = useState<{ id: string; role: string; content: string }[]>([]);
  const [isChatMode, setIsChatMode] = useState(false);

  useEffect(() => {
    setIsChatMode(selectedModel === 'Brainstorming Chat');
    if (selectedModel === 'Brainstorming Chat' && draftTaskId) {
      api<{ id: string; role: string; content: string }[]>(`/tasks/${draftTaskId}/chat`)
        .then(setChatMessages)
        .catch(() => setChatMessages([]));
    }
  }, [selectedModel, draftTaskId]);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (!(e.target as HTMLElement).closest('.dropdown-container')) {
        setIsSkillDropdownOpen(false);
        setIsModelDropdownOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const refresh = () => {
    if (!activeRunId) {
      setRun(null);
      return;
    }
    api<RunRow>(`/runs/${activeRunId}`)
      .then(setRun)
      .catch((e) => setError(e.message));
  };

  useEffect(() => {
    setRun(null);
    setError('');
    refresh();
    if (!activeRunId) return;
    const timer = window.setInterval(refresh, 2500);
    return () => window.clearInterval(timer);
  }, [activeRunId]);

  const updateJumpButton = () => {
    const area = resultScrollRef.current;
    setShowJumpToBottom(
      Boolean(
        area && area.scrollHeight - area.scrollTop - area.clientHeight > 96,
      ),
    );
  };

  useEffect(() => {
    const frame = window.requestAnimationFrame(updateJumpButton);
    return () => window.cancelAnimationFrame(frame);
  }, [activeRunId, run]);

  useEffect(() => {
    if (!activeRunId || !composerRef.current) return;
    const observer = new ResizeObserver(() => {
      setJumpBottom((composerRef.current?.offsetHeight || 120) + 40);
    });
    observer.observe(composerRef.current);
    return () => observer.disconnect();
  }, [activeRunId]);

  const jumpToBottom = () => {
    const area = resultScrollRef.current;
    if (area) area.scrollTo({ top: area.scrollHeight, behavior: 'smooth' });
  };

  const handleSend = async () => {
    if (!promptText.trim() || sending) return;
    setSending(true);
    setError('');
    try {
      const brief = promptText.trim();
      if (selectedModel === 'Brainstorming Chat' && draftTaskId) {
        const res = await api<{ reply: string }>(`/tasks/${draftTaskId}/chat`, {
          method: 'POST',
          body: JSON.stringify({ message: brief }),
        });
        setChatMessages((prev) => [
          ...prev,
          { id: crypto.randomUUID(), role: 'user', content: brief },
          { id: crypto.randomUUID(), role: 'assistant', content: res.reply },
        ]);
        setPromptText('');
        setSending(false);
        return;
      }
      const result = await api<{ id: string; taskId: string }>('/runs', {
        method: 'POST',
        body: JSON.stringify({
          brief,
          episodeCount,
          styles: selectedSkills,
          taskId: draftTaskId,
          workspaceId,
        }),
      });
      onSubmitPrompt(brief, selectedModel, result.id, result.taskId);
      setPromptText('');
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Gagal mengirim prompt.');
    } finally {
      setSending(false);
    }
  };

  return (
    <main className="flex-1 h-screen bg-[#FFFFFF] flex flex-col relative overflow-hidden">
      {/* Top Bar */}
      <div className="h-14 px-6 flex items-center justify-end border-b border-[#ECECEC]/60 bg-white z-10 shrink-0">
        <button
          onClick={onOpenWorkspaceModal}
          className="flex items-center gap-2 px-3 py-1.5 rounded-xl border border-[#E5E7EB] text-[#374151] hover:bg-[#F9F9F8] hover:border-[#D1D5DB] text-xs font-medium transition-all shadow-2xs"
          title="Open Workspace Settings"
        >
          <Box size={14} className="text-[#6B7280]" />
          <span>Workspace</span>
        </button>
      </div>

      {/* Center Content Area */}
      <main
        className={`flex-1 min-h-0 mx-auto w-full flex flex-col justify-start [scrollbar-width:none] [-ms-overflow-style:none] [&::-webkit-scrollbar]:hidden ${activeRunId ? 'max-w-none overflow-hidden pt-0 pb-0' : 'max-w-4xl px-6 overflow-y-auto pt-8 md:pt-12 pb-12 space-y-6'}`}
      >
        {/* Pill & Headline */}
        {!activeRunId && (
          <div className="flex flex-col items-center text-center space-y-3">
            <div
              className="inline-flex items-center gap-2 px-3.5 py-1 rounded-full bg-[#F3F4F6] border border-[#E5E7EB] text-xs font-medium text-[#374151]"
              title="Subscription Plan"
            >
              <span>Get Vidoo ULTRA</span>
              <span className="text-[#D1D5DB]">•</span>
              <button
                className="text-[#F97316] font-semibold hover:underline flex items-center gap-1"
                title="Contact Sales"
              >
                Contact Sales
              </button>
            </div>

            <div className="space-y-1 flex flex-col items-center">
              <VidooLogo className="my-1" />
              <p className="text-base sm:text-lg text-[#6B7280] font-normal">
                What can I do for you today?
              </p>
            </div>
          </div>
        )}

        {activeRunId ? (
          <div
            ref={resultScrollRef}
            onScroll={updateJumpButton}
            className="flex-1 min-h-0 overflow-y-auto pt-8 pb-8 [scrollbar-width:thin]"
          >
            <div className="max-w-6xl mx-auto px-6">
              {run && <RunResult run={run} onRefresh={refresh} />}
              {error && <p className="text-xs text-red-600">{error}</p>}
            </div>
          </div>
        ) : isChatMode ? (
          <div className="flex-1 min-h-0 overflow-y-auto pt-4 pb-4 space-y-4 px-2">
            {chatMessages.length === 0 ? (
              <div className="text-center text-[#9CA3AF] text-xs py-8">
                Mulai percakapan brainstorming dengan Vidoo Brainstorming AI...
              </div>
            ) : (
              chatMessages.map((msg) => (
                <div
                  key={msg.id}
                  className={`flex flex-col ${msg.role === 'user' ? 'items-end' : 'items-start'}`}
                >
                  <div
                    className={`max-w-[85%] rounded-2xl px-4 py-3 text-sm whitespace-pre-wrap ${
                      msg.role === 'user'
                        ? 'bg-[#171717] text-white rounded-br-sm'
                        : 'bg-[#F3F4F6] text-[#171717] rounded-bl-sm border border-[#E5E7EB]'
                    }`}
                  >
                    {msg.content}
                  </div>
                </div>
              ))
            )}
          </div>
        ) : error ? (
          <p className="text-xs text-red-600">{error}</p>
        ) : null}

        {/* PromptComposer */}
        <div
          ref={composerRef}
          className={`w-full bg-white border border-[#E5E7EB] rounded-2xl shadow-sm p-3.5 focus-within:border-[#9CA3AF] focus-within:ring-2 focus-within:ring-[#F3F4F6] transition-all ${activeRunId ? 'shrink-0 mb-5 z-10 max-w-6xl mx-auto' : ''}`}
        >
          <textarea
            ref={textareaRef}
            value={promptText}
            onChange={(e) => setPromptText(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.shiftKey) {
                e.preventDefault();
                handleSend();
              }
            }}
            placeholder="Ask Vidoo to generate video"
            className="w-full resize-none border-0 focus:outline-none text-[#171717] placeholder-[#9CA3AF] text-sm bg-transparent min-h-[52px] max-h-[150px] px-1.5 py-1"
            rows={2}
          />

          {/* Composer Footer Bar */}
          <div className="flex items-center justify-between pt-2.5 border-t border-[#F3F4F6] mt-2">
            {/* Left Controls */}
            <div className="flex items-center gap-2 relative">
              <div className="relative group/tooltip">
                <button
                  className="p-1.5 rounded-lg text-[#6B7280] hover:bg-[#F3F4F6] hover:text-[#171717] transition-colors"
                  title="Lampirkan File"
                >
                  <Paperclip size={16} />
                </button>
                <div className="absolute bottom-full left-1/2 -translate-x-1/2 mb-1.5 hidden group-hover/tooltip:flex px-2.5 py-1 bg-[#171717] text-white text-[10px] font-medium rounded-md whitespace-nowrap shadow-md z-30 pointer-events-none">
                  Lampirkan File
                  <div className="absolute top-full left-1/2 -translate-x-1/2 border-4 border-transparent border-t-[#171717]" />
                </div>
              </div>
              <label className="text-[11px] text-[#6B7280] flex items-center gap-1">
                Episode
                <input
                  type="number"
                  min={1}
                  max={100}
                  value={episodeCount}
                  onChange={(e) =>
                    setEpisodeCount(
                      Math.min(100, Math.max(1, Number(e.target.value) || 1)),
                    )
                  }
                  className="w-10 rounded-md border border-[#E5E7EB] px-1 py-0.5 text-center text-[#171717]"
                />
              </label>
            </div>

            {/* Right Controls: Both Dropdowns & Send Button */}
            <div className="flex items-center gap-2">
              {/* Skills Dropdown */}
              <div className="relative dropdown-container">
                <button
                  onClick={() => setIsSkillDropdownOpen(!isSkillDropdownOpen)}
                  className="flex items-center gap-1.5 px-3 py-1 rounded-lg text-xs font-medium text-[#4B5563] hover:bg-[#F3F4F6] transition-colors border border-[#E5E7EB]"
                  title="Select AI Skill"
                >
                  <Sparkles size={14} className="text-[#6B7280]" />
                  <span>
                    {selectedSkills.length
                      ? `${selectedSkills.length} SuperDirector`
                      : 'Auto SuperDirector'}
                  </span>
                  <ChevronDown size={13} className="text-[#9CA3AF]" />
                </button>

                {isSkillDropdownOpen && (
                  <div
                    className={`absolute right-0 ${activeRunId ? 'bottom-full mb-1.5' : 'mt-1.5'} w-48 bg-white border border-[#E5E7EB] rounded-xl shadow-lg py-1.5 z-20`}
                  >
                    <button
                      onClick={() => {
                        setSelectedSkills([]);
                        setIsSkillDropdownOpen(false);
                      }}
                      className={`w-full text-left px-3 py-1.5 text-xs hover:bg-[#F3F4F6] ${selectedSkills.length === 0 ? 'font-semibold' : ''}`}
                    >
                      Auto · sesuai brief
                    </button>
                    {directorStyles.map(([id, label]) => (
                      <button
                        key={id}
                        onClick={() => {
                          setSelectedSkills((current) =>
                            current.includes(id)
                              ? current.filter((item) => item !== id)
                              : current.length < 5
                                ? [...current, id]
                                : current,
                          );
                        }}
                        className={`w-full text-left px-3 py-1.5 text-xs text-[#374151] hover:bg-[#F3F4F6] transition-colors ${selectedSkills.includes(id) ? 'font-semibold bg-[#F3F4F6]' : ''}`}
                        title={`Activate ${label}`}
                      >
                        {selectedSkills.includes(id) ? '✓ ' : ''}
                        {label}
                      </button>
                    ))}
                    <p className="px-3 pt-1 text-[10px] text-[#9CA3AF]">
                      Pilih maksimal 5
                    </p>
                  </div>
                )}
              </div>

              {/* Model Dropdown */}
              <div className="relative dropdown-container">
                <button
                  onClick={() => setIsModelDropdownOpen(!isModelDropdownOpen)}
                  className="flex items-center gap-1.5 px-3 py-1 rounded-lg text-xs font-medium text-[#4B5563] hover:bg-[#F3F4F6] transition-colors border border-[#E5E7EB]"
                  title="Select Mode"
                >
                  <Bot size={14} className="text-[#6B7280]" />
                  <span>{selectedModel}</span>
                  <ChevronDown size={13} className="text-[#9CA3AF]" />
                </button>

                {isModelDropdownOpen && (
                  <div
                    className={`absolute right-0 ${activeRunId ? 'bottom-full mb-1.5' : 'mt-1.5'} w-52 bg-white border border-[#E5E7EB] rounded-xl shadow-lg py-1.5 z-20`}
                  >
                    {models.map((m) => (
                      <button
                        key={m.id}
                        onClick={() => {
                          setSelectedModel(m.name);
                          setIsModelDropdownOpen(false);
                        }}
                        className={`w-full text-left px-3 py-2 text-xs transition-colors flex flex-col ${
                          selectedModel === m.name
                            ? 'bg-[#F3F4F6] font-semibold text-[#171717]'
                            : 'text-[#374151] hover:bg-[#F9F9F8]'
                        }`}
                        title={`Switch to ${m.name}`}
                      >
                        <span>{m.name}</span>
                        <span className="text-[10px] text-[#9CA3AF]">
                          {m.provider}
                        </span>
                      </button>
                    ))}
                  </div>
                )}
              </div>

              {/* Send Button */}
              <button
                onClick={handleSend}
                disabled={!promptText.trim() || sending}
                className={`w-8 h-8 rounded-full flex items-center justify-center transition-all ${
                  promptText.trim() && !sending
                    ? 'bg-[#171717] text-white hover:bg-black shadow-xs scale-100'
                    : 'bg-[#E5E7EB] text-[#9CA3AF] cursor-not-allowed scale-95'
                }`}
                title="Send Prompt (Enter)"
              >
                <ArrowUp size={16} />
              </button>
            </div>
          </div>
        </div>

        {/* Try an Example */}
        {!activeRunId && (
          <ExampleCards
            cards={exampleCardsData}
            onSelectPrompt={(prompt) => setPromptText(prompt)}
          />
        )}
      </main>
      {activeRunId && showJumpToBottom && (
        <button
          type="button"
          onClick={jumpToBottom}
          style={{ bottom: jumpBottom }}
          className="absolute left-1/2 -translate-x-1/2 z-20 w-10 h-10 rounded-full border border-[#E5E7EB] bg-white text-[#171717] shadow-lg flex items-center justify-center hover:bg-[#F9F9F8] transition-colors"
          title="Langsung ke bagian paling bawah"
          aria-label="Langsung ke bagian paling bawah"
        >
          <ArrowDown size={18} />
        </button>
      )}
    </main>
  );
};
