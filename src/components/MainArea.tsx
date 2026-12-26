import React, { useState, useRef, useEffect, useLayoutEffect } from 'react';
import {
  Box,
  ChevronDown,
  Paperclip,
  ArrowDown,
  ArrowUp,
  Sparkles,
  Gem,
  Bot,
  PanelRight,
} from 'lucide-react';
import { ModelItem } from '../types';
import { exampleCardsData } from '../data/mockData';
import { ExampleCards } from './ExampleCards';
import { RunResult } from './RunResult';
import { VidooEyes } from './VidooEyes';
import { FlowJobsSidebar, PendingJobBadge, pendingRows } from './FlowJobsSidebar';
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

const storyboardColumnClass = 'mx-auto w-full max-w-6xl px-6';
const promptPlaceholder = 'Ask Vidoo to generate video';
const storyboardSuggestions = [
  'Buat storyboard tentang rahasia di balik sebuah surat.',
  'Buat adegan pembuka misteri di stasiun saat hujan.',
  'Buat microdrama tentang dua sahabat yang bertemu kembali.',
];
const chatSuggestions = [
  'Bantu saya cari ide konflik untuk microdrama.',
  'Beri saya ide pembuka untuk cerita misteri.',
];

function IdlePromptSuggestion({ chat }: { chat: boolean }) {
  const [text, setText] = useState(promptPlaceholder);

  useEffect(() => {
    const suggestions = chat ? chatSuggestions : storyboardSuggestions;
    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
    let timer: ReturnType<typeof setTimeout>;
    let index = 0;
    let length = 0;

    const typeNext = () => {
      const suggestion = suggestions[index];
      setText(suggestion.slice(0, ++length));
      if (length < suggestion.length) {
        timer = setTimeout(typeNext, 45);
      } else {
        index = (index + 1) % suggestions.length;
        length = 0;
        timer = setTimeout(typeNext, 2600);
      }
    };
    const start = () => {
      clearTimeout(timer);
      if (reducedMotion.matches) {
        setText(suggestions[0]);
      } else {
        setText(promptPlaceholder);
        index = 0;
        length = 0;
        timer = setTimeout(typeNext, 1200);
      }
    };
    start();
    reducedMotion.addEventListener('change', start);
    return () => {
      clearTimeout(timer);
      reducedMotion.removeEventListener('change', start);
    };
  }, [chat]);

  return (
    <span aria-hidden="true" className="pointer-events-none absolute inset-x-1.5 top-1 max-h-full overflow-hidden text-sm text-[#9CA3AF]">
      {text}
    </span>
  );
}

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
      <VidooEyes />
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
  const [promptFocused, setPromptFocused] = useState(false);
  const [selectedModel, setSelectedModel] = useState('Storyboard');
  const [isModelDropdownOpen, setIsModelDropdownOpen] = useState(false);
  const [isSkillDropdownOpen, setIsSkillDropdownOpen] = useState(false);
  const [selectedSkills, setSelectedSkills] = useState<string[]>([]);
  const [episodeCount, setEpisodeCount] = useState(1);
  const [run, setRun] = useState<RunRow | null>(null);
  const [error, setError] = useState('');
  const [sending, setSending] = useState(false);
  const [flowJobsOpen, setFlowJobsOpen] = useState(false);
  const [canJumpDown, setCanJumpDown] = useState(false);
  const showPromptSuggestion = !promptText && !promptFocused && !sending && (!activeRunId || !canJumpDown);
  const pendingFlowJobs = pendingRows(run?.id === activeRunId ? run : null);
  const pendingFlowCount = pendingFlowJobs.filter(job => job.status === 'PENDING').length;
  const flowJobsButtonRef = useRef<HTMLButtonElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const resultScrollRef = useRef<HTMLElement>(null);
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

  const refreshVersion = useRef(0);
  const refresh = async () => {
    const version = ++refreshVersion.current;
    if (!activeRunId) {
      setRun(null);
      return;
    }
    try {
      const next = await api<RunRow>(`/runs/${activeRunId}`);
      if (version === refreshVersion.current) setRun(next);
    } catch (error) {
      if (version === refreshVersion.current) setError(error instanceof Error ? error.message : 'Gagal membaca storyboard.');
    }
  };

  useEffect(() => {
    setRun(null);
    setError('');
    let stopped = false;
    let timer: number | undefined;
    const poll = async () => {
      await refresh();
      if (!stopped && activeRunId) timer = window.setTimeout(poll, 1000);
    };
    void poll();
    return () => {
      stopped = true;
      ++refreshVersion.current;
      window.clearInterval(timer);
    };
  }, [activeRunId]);

  useLayoutEffect(() => {
    const viewport = resultScrollRef.current;
    if (!viewport) return;

    const update = () => {
      setCanJumpDown(viewport.scrollHeight - viewport.scrollTop - viewport.clientHeight > 2);
    };
    const composer = composerRef.current;
    const observer = new ResizeObserver(entries => {
      if (
        composer &&
        entries.some(entry => entry.target === composer) &&
        document.activeElement === textareaRef.current &&
        getComputedStyle(composer).visibility === 'visible'
      ) {
        viewport.scrollTop = viewport.scrollHeight;
      }
      update();
    });
    observer.observe(viewport);
    if (viewport.firstElementChild) observer.observe(viewport.firstElementChild);
    if (composer) observer.observe(composer);
    viewport.addEventListener('scroll', update, { passive: true });
    update();
    return () => {
      observer.disconnect();
      viewport.removeEventListener('scroll', update);
    };
  }, [activeRunId]);

  const jumpToBottom = () => {
    const viewport = resultScrollRef.current;
    if (!viewport) return;
    viewport.scrollTo({
      top: viewport.scrollHeight,
      behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth',
    });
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
      <div className="h-14 pl-3 pr-6 flex items-center gap-3 border-b border-[#ECECEC]/60 bg-white z-10 shrink-0">
        <span className="mr-auto inline-flex items-center gap-2 whitespace-nowrap rounded-full border border-[#B89652] bg-linear-to-br from-[#292217] via-[#191611] to-[#101010] px-3 py-1.5 text-xs shadow-sm">
          <Gem size={14} aria-hidden="true" className="shrink-0 text-[#E9CD89]" />
          <span className="font-medium text-[#F5E9CF]">Vidoo Credit</span>
          <span aria-hidden="true" className="h-3 w-px bg-[#846B3C]" />
          <span className="font-semibold text-[#F6DA95] tabular-nums">500.000</span>
        </span>
        <button
          onClick={onOpenWorkspaceModal}
          className="flex items-center gap-2 px-3 py-1.5 rounded-[5px] border border-[#E5E7EB] text-[#374151] hover:bg-[#F9F9F8] hover:border-[#D1D5DB] text-xs font-medium transition-all shadow-2xs"
          title="Open Workspace Settings"
        >
          <Box size={14} className="text-[#6B7280]" />
          <span>Workspace</span>
        </button>
        <button
          ref={flowJobsButtonRef}
          type="button"
          onClick={() => setFlowJobsOpen(open => !open)}
          aria-expanded={flowJobsOpen}
          aria-controls={flowJobsOpen ? 'flow-jobs-sidebar' : undefined}
          className={`flex shrink-0 items-center gap-2 rounded-[5px] border px-3 py-1.5 text-xs font-medium ${flowJobsOpen ? 'border-[#171717] bg-[#171717] text-white' : 'border-[#E5E7EB] text-[#374151] hover:bg-[#F9F9F8]'}`}
          title="Vidoo Job"
        >
          <PanelRight size={14} aria-hidden="true" />
          <span>Vidoo Job</span>
          <PendingJobBadge count={pendingFlowCount} />
        </button>
      </div>

      {/* Center Content Area */}
      <main
        ref={activeRunId ? resultScrollRef : undefined}
        className={`mx-auto flex min-h-0 w-full flex-1 flex-col justify-start overflow-y-auto ${activeRunId ? '[scrollbar-width:thin]' : 'max-w-4xl space-y-6 px-6 pt-8 pb-12 [scrollbar-width:none] md:pt-12 [&::-webkit-scrollbar]:hidden'}`}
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
          <div className={`${storyboardColumnClass} shrink-0 pt-8 pb-4`}>
            {run && <RunResult run={run} onRefresh={refresh} />}
            {error && <p className="text-xs text-red-600">{error}</p>}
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
                    className={`max-w-[85%] rounded-[5px] px-4 py-3 text-sm whitespace-pre-wrap ${
                      msg.role === 'user'
                        ? 'bg-[#171717] text-white'
                        : 'bg-[#F3F4F6] text-[#171717] border border-[#E5E7EB]'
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
        <div className={activeRunId ? `${storyboardColumnClass} mt-auto mb-5 shrink-0 ${canJumpDown ? 'invisible' : ''}` : 'w-full'}>
        <div
          ref={composerRef}
          className={`w-full rounded-[5px] border border-[#E5E7EB] bg-white p-2.5 shadow-sm transition-[opacity,translate,border-color,box-shadow] duration-200 ease-out focus-within:border-[#9CA3AF] focus-within:ring-2 focus-within:ring-[#F3F4F6] motion-reduce:translate-y-0 motion-reduce:transition-none ${
            activeRunId && canJumpDown ? 'translate-y-1.5 opacity-0' : 'translate-y-0 opacity-100'
          }`}
        >
          <div className="relative">
          <textarea
            ref={textareaRef}
            value={promptText}
            aria-label="Prompt Vidoo"
            onFocus={() => setPromptFocused(true)}
            onBlur={() => setPromptFocused(false)}
            onChange={(e) => setPromptText(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.shiftKey) {
                e.preventDefault();
                handleSend();
              }
            }}
            placeholder={showPromptSuggestion ? undefined : promptPlaceholder}
            className="block w-full min-h-12 max-h-24 field-sizing-content resize-none border-0 bg-transparent px-1.5 py-1 text-sm text-[#171717] placeholder-[#9CA3AF] focus:outline-none"
            rows={2}
          />
          {showPromptSuggestion && <IdlePromptSuggestion chat={isChatMode} />}
          </div>

          {/* Composer Footer Bar */}
          <div className="mt-1.5 flex items-center justify-between border-t border-[#F3F4F6] pt-1.5">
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

        </div>

        {/* Try an Example */}
        {!activeRunId && (
          <ExampleCards
            cards={exampleCardsData}
            onSelectPrompt={(prompt) => setPromptText(prompt)}
          />
        )}
      </main>
      {activeRunId && canJumpDown && (
        <button
          type="button"
          onClick={jumpToBottom}
          aria-label="Gulir ke paling bawah"
          title="Gulir ke paling bawah"
          className="absolute bottom-3 left-1/2 z-10 flex size-8 -translate-x-1/2 items-center justify-center rounded-full border border-[#E5E7EB] bg-white text-[#374151] shadow-md hover:bg-[#F3F4F6]"
        >
          <ArrowDown size={16} aria-hidden="true" />
        </button>
      )}
      {flowJobsOpen && (
        <FlowJobsSidebar runId={activeRunId} pending={pendingFlowJobs} onClose={() => {
          setFlowJobsOpen(false);
          flowJobsButtonRef.current?.focus();
        }} />
      )}
    </main>
  );
};
