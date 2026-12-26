import React, { useState } from 'react';
import {
  PanelLeft,
  PlusCircle,
  Key,
  LayoutGrid,
  Puzzle,
  FolderPlus,
  MoreHorizontal,
  Folder,
  Trash2,
  PackageOpen,
  Code2,
  Edit2,
  Activity,
  Film,
  CalendarDays,
} from 'lucide-react';
import { TaskItem, ProjectItem } from '../types';
import { VidooEyes } from './VidooEyes';

interface SidebarProps {
  collapsed: boolean;
  onToggleCollapse: () => void;
  activeNav: string;
  onSelectNav: (nav: string) => void;
  tasks: TaskItem[];
  activeTaskId: string;
  onSelectTask: (id: string) => void;
  projects: ProjectItem[];
  activeProjectId: string | null;
  onSelectProject: (id: string) => void;
  onNewProject: () => void;
  onNewTask: () => void;
  onDeleteProject: (id: string) => void;
  onDeleteTask: (id: string) => void;
  onRenameProject: (id: string, newName: string) => void;
  onRenameTask: (id: string, newTitle: string) => void;
}

export const Sidebar: React.FC<SidebarProps> = ({
  collapsed,
  onToggleCollapse,
  activeNav,
  onSelectNav,
  tasks,
  activeTaskId,
  onSelectTask,
  projects,
  activeProjectId,
  onSelectProject,
  onNewProject,
  onNewTask,
  onDeleteProject,
  onDeleteTask,
  onRenameProject,
  onRenameTask,
}) => {
  const [activeMenuId, setActiveMenuId] = useState<string | null>(null);
  const [activeMenuType, setActiveMenuType] = useState<
    'project' | 'task' | null
  >(null);
  const [renameData, setRenameData] = useState<{
    id: string;
    type: 'project' | 'task';
    title: string;
  } | null>(null);
  const [inputVal, setInputVal] = useState('');

  const navItems = [
    { id: 'task', label: 'Task', icon: PlusCircle },
    { id: 'flow-monitor', label: 'Vidoo Job', icon: Activity },
    { id: 'scheduler', label: 'Vidoo Scheduler', icon: CalendarDays },
    { id: 'channels', label: 'Api Key', icon: Key },
    { id: 'vidoo-api', label: 'Vidoo Api', icon: Code2 },
    { id: 'pricing', label: 'Pricing', icon: LayoutGrid },
    { id: 'plugin', label: 'Pick Your Engine', icon: Puzzle },
  ];

  return (
    <aside
      className={`h-screen bg-[#F9F9F8] border-r border-[#ECECEC] flex flex-col relative select-none ${
        collapsed ? 'w-16' : 'w-64'
      }`}
    >
      {/* Header */}
      <div className="h-14 px-3 flex items-center justify-between border-b border-[#ECECEC]/60">
        {!collapsed ? (
          <div className="flex items-center gap-2.5">
            <VidooEyes compact />
            <span className="font-semibold text-[#171717] text-base tracking-tight">
              Vidoo
            </span>
          </div>
        ) : (
          <div className="w-0 overflow-hidden" />
        )}
        <button
          onClick={onToggleCollapse}
          className={`p-1.5 rounded-lg text-[#6B7280] hover:bg-[#EAEAE8] hover:text-[#171717] shrink-0 ${collapsed ? 'mx-auto' : ''}`}
          title={collapsed ? 'Expand Sidebar' : 'Collapse Sidebar'}
        >
          <PanelLeft size={18} />
        </button>
      </div>

      {/* Nav Menu */}
      <div className="px-3 py-3 space-y-0.5 border-b border-[#ECECEC]/60">
        {navItems.map((item) => {
          const Icon = item.icon;
          const isActive = activeNav === item.id;
          return (
            <button
              key={item.id}
              onClick={() => onSelectNav(item.id)}
              className={`group/nav-item relative w-full flex items-center gap-3 px-2.5 py-2 rounded-lg text-sm font-medium ${
                isActive
                  ? 'bg-[#EAEAE8] text-[#171717]'
                  : 'text-[#6B7280] hover:bg-[#EAEAE8]/60 hover:text-[#171717]'
              } ${collapsed ? 'justify-center px-0' : ''}`}
              aria-label={collapsed ? item.label : undefined}
            >
              <Icon
                size={18}
                className={isActive ? 'text-[#171717]' : 'text-[#6B7280]'}
              />
              {!collapsed && <span className="truncate">{item.label}</span>}
              {collapsed && (
                <span
                  aria-hidden="true"
                  className="pointer-events-none invisible absolute top-1/2 left-full z-[60] ml-3 -translate-y-1/2 whitespace-nowrap rounded-[5px] bg-[#171717] px-2.5 py-1.5 text-xs font-medium text-white opacity-0 shadow-md transition-opacity group-hover/nav-item:visible group-hover/nav-item:opacity-100 group-focus-visible/nav-item:visible group-focus-visible/nav-item:opacity-100"
                >
                  {item.label}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {/* Scrollable Content: Tasks */}
      <div className="flex-1 overflow-y-auto px-3 py-3 space-y-5">
        {/* Tasks Section */}
        <div>
          {!collapsed && (
            <div className="flex items-center justify-between px-2 mb-2">
              <span className="text-xs font-semibold uppercase tracking-wider text-[#6B7280]">
                Recent Tasks
              </span>
              <button
                onClick={onNewTask}
                className="p-1 rounded text-[#6B7280] hover:bg-[#EAEAE8] hover:text-[#171717]"
                title="New Task"
              >
                <PlusCircle size={15} />
              </button>
            </div>
          )}
          {tasks.length === 0 && !collapsed ? (
            <div className="flex flex-col items-center justify-center py-4 text-[#9CA3AF] space-y-1">
              <PackageOpen size={20} strokeWidth={1.5} />
              <span className="text-[11px] font-medium">Empty</span>
            </div>
          ) : (
            <div className="space-y-1">
              {tasks.map((task) => {
                const isSelected = activeTaskId === task.id;
                return (
                  <div
                    key={task.id}
                    onClick={() => onSelectTask(task.id)}
                    className={`group relative flex items-center justify-between px-2.5 py-2 rounded-lg cursor-pointer text-xs ${
                      isSelected
                        ? 'bg-[#EAEAE8] text-[#171717] font-semibold'
                        : 'text-[#4B5563]'
                    } ${collapsed ? 'justify-center px-0' : ''}`}
                    title={collapsed ? task.title : undefined}
                  >
                    <div className="flex items-center gap-2.5 overflow-hidden">
                      {!collapsed && <Film size={14} aria-hidden="true" className="shrink-0 text-[#6B7280]" />}
                      <span className="truncate">{task.title}</span>
                    </div>

                    {!collapsed && (
                      <div className="relative">
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            setActiveMenuId(
                              activeMenuId === task.id ? null : task.id,
                            );
                            setActiveMenuType('task');
                          }}
                          className="p-1 rounded text-[#9CA3AF] hover:text-[#171717]"
                        >
                          <MoreHorizontal size={14} />
                        </button>

                        {activeMenuId === task.id &&
                          activeMenuType === 'task' && (
                            <div className="absolute right-0 mt-1 w-36 bg-white border border-[#E5E7EB] rounded-xl shadow-2xl py-1 z-[100] space-y-0.5">
                              <button
                                onClick={(e) => {
                                  e.stopPropagation();
                                  setActiveMenuId(null);
                                  setRenameData({
                                    id: task.id,
                                    type: 'task',
                                    title: task.title,
                                  });
                                  setInputVal(task.title);
                                }}
                                className="w-full flex items-center gap-2 px-3 py-1.5 text-xs text-[#374151] hover:bg-[#F3F4F6]"
                              >
                                <Edit2 size={13} />
                                <span>Rename</span>
                              </button>
                              <button
                                onClick={(e) => {
                                  e.stopPropagation();
                                  onDeleteTask(task.id);
                                  setActiveMenuId(null);
                                }}
                                className="w-full flex items-center gap-2 px-3 py-1.5 text-xs text-[#DC2626] hover:bg-[#FEF2F2]"
                              >
                                <Trash2 size={13} />
                                <span>Delete</span>
                              </button>
                            </div>
                          )}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* Footer: User Profile */}
      <div className="p-3 border-t border-[#ECECEC] bg-[#F9F9F8] shrink-0">
        <div
          className={`flex items-center rounded-xl hover:bg-[#EAEAE8] cursor-pointer ${collapsed ? 'justify-center py-1.5' : 'justify-between p-2'}`}
        >
          <div className={`flex items-center gap-2.5 ${collapsed ? 'shrink-0' : 'min-w-0 overflow-hidden'}`}>
            <div className="flex size-8 shrink-0 items-center justify-center rounded-full bg-[#E5E7EB] text-base font-bold text-[#374151]">
              B
            </div>
            {!collapsed && (
              <div className="overflow-hidden">
                <div className="flex items-center gap-1.5">
                  <p className="truncate text-xs font-semibold text-[#171717]">BrainSoft</p>
                  <span className="shrink-0 rounded-full border border-[#B89652] bg-[#191611] px-1.5 py-0.5 text-[9px] leading-none font-bold tracking-wide text-[#F6DA95]">
                    ULTRA
                  </span>
                </div>
              </div>
            )}
          </div>
          {!collapsed && (
            <span className="text-[#6B7280] text-xs font-bold">^</span>
          )}
        </div>
      </div>
      {renameData && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="bg-white rounded-2xl max-w-sm w-full p-6 space-y-4 shadow-xl border border-[#E5E7EB]">
            <h3 className="font-semibold text-sm">
              {renameData.type === 'project' ? 'Rename Workspace' : 'Rename Task'}
            </h3>
            <input
              type="text"
              value={inputVal}
              onChange={(e) => setInputVal(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  if (inputVal.trim()) {
                    if (renameData.type === 'project') {
                      onRenameProject(renameData.id, inputVal.trim());
                    } else {
                      onRenameTask(renameData.id, inputVal.trim());
                    }
                  }
                  setRenameData(null);
                } else if (e.key === 'Escape') {
                  setRenameData(null);
                }
              }}
              autoFocus
              className="w-full px-3 py-2 border border-[#E5E7EB] rounded-xl text-xs focus:outline-none focus:border-[#171717]"
            />
            <div className="flex justify-end gap-2">
              <button
                onClick={() => setRenameData(null)}
                className="px-3 py-1.5 rounded-lg border border-[#E5E7EB] text-xs"
              >
                Cancel
              </button>
              <button
                onClick={() => {
                  if (inputVal.trim()) {
                    if (renameData.type === 'project') {
                      onRenameProject(renameData.id, inputVal.trim());
                    } else {
                      onRenameTask(renameData.id, inputVal.trim());
                    }
                  }
                  setRenameData(null);
                }}
                className="px-3 py-1.5 rounded-lg bg-[#171717] text-white text-xs"
              >
                Save
              </button>
            </div>
          </div>
        </div>
      )}
    </aside>
  );
};
