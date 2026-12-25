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
} from 'lucide-react';
import { TaskItem, ProjectItem } from '../types';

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

  const navItems = [
    { id: 'task', label: 'Task', icon: PlusCircle },
    { id: 'channels', label: 'Api Key', icon: Key },
    { id: 'vidoo-api', label: 'Vidoo Api', icon: Code2 },
    { id: 'workspace', label: 'Workspace', icon: LayoutGrid },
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
            <div className="w-7 h-7 rounded-lg bg-[#171717] text-white flex items-center justify-center font-bold text-sm tracking-wider">
              V
            </div>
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
              className={`w-full flex items-center gap-3 px-2.5 py-2 rounded-lg text-sm font-medium ${
                isActive
                  ? 'bg-[#EAEAE8] text-[#171717]'
                  : 'text-[#6B7280] hover:bg-[#EAEAE8]/60 hover:text-[#171717]'
              } ${collapsed ? 'justify-center px-0' : ''}`}
              title={collapsed ? item.label : undefined}
            >
              <Icon
                size={18}
                className={isActive ? 'text-[#171717]' : 'text-[#6B7280]'}
              />
              {!collapsed && <span className="truncate">{item.label}</span>}
            </button>
          );
        })}
      </div>

      {/* Scrollable Content: Workspaces & Tasks */}
      <div className="flex-1 overflow-y-auto px-3 py-3 space-y-5">
        {/* Workspaces Section */}
        <div>
          {!collapsed && (
            <div className="flex items-center justify-between px-2 mb-2">
              <span className="text-xs font-semibold uppercase tracking-wider text-[#6B7280]">
                Workspaces
              </span>
              <button
                onClick={onNewProject}
                className="p-1 rounded text-[#6B7280] hover:bg-[#EAEAE8] hover:text-[#171717]"
                title="New Workspace"
              >
                <FolderPlus size={15} />
              </button>
            </div>
          )}
          {projects.length === 0 && !collapsed ? (
            <div className="flex flex-col items-center justify-center py-4 text-[#9CA3AF] space-y-1">
              <PackageOpen size={20} strokeWidth={1.5} />
              <span className="text-[11px] font-medium">Empty</span>
            </div>
          ) : (
            <div className="space-y-0.5">
              {projects.map((proj) => (
                <div
                  key={proj.id}
                  onClick={() => onSelectProject(proj.id)}
                  className={`group relative flex items-center justify-between px-2.5 py-1.5 rounded-lg text-xs font-medium text-[#4B5563] cursor-pointer ${
                    collapsed ? 'justify-center px-0' : ''
                  } ${activeProjectId === proj.id ? 'bg-[#EAEAE8]' : ''}`}
                  title={collapsed ? proj.name : undefined}
                >
                  <div className="flex items-center gap-2.5 overflow-hidden">
                    <Folder size={15} className="text-[#9CA3AF] shrink-0" />
                    {!collapsed && (
                      <span className="truncate">{proj.name}</span>
                    )}
                  </div>

                  {!collapsed && (
                    <div className="relative">
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          setActiveMenuId(
                            activeMenuId === proj.id ? null : proj.id,
                          );
                          setActiveMenuType('project');
                        }}
                        className="p-1 rounded text-[#9CA3AF] hover:text-[#171717]"
                      >
                        <MoreHorizontal size={14} />
                      </button>

                      {activeMenuId === proj.id &&
                        activeMenuType === 'project' && (
                          <div className="absolute right-0 mt-1 w-36 bg-white border border-[#E5E7EB] rounded-xl shadow-lg py-1 z-30 space-y-0.5">
                            <button
                              onClick={(e) => {
                                e.stopPropagation();
                                const newName = prompt(
                                  'Enter new workspace name:',
                                  proj.name,
                                );
                                if (newName) {
                                  onRenameProject(proj.id, newName);
                                }
                                setActiveMenuId(null);
                              }}
                              className="w-full flex items-center gap-2 px-3 py-1.5 text-xs text-[#374151] hover:bg-[#F3F4F6]"
                            >
                              <Edit2 size={13} />
                              <span>Rename</span>
                            </button>
                            <button
                              onClick={(e) => {
                                e.stopPropagation();
                                onDeleteProject(proj.id);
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
              ))}
            </div>
          )}
        </div>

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
                            <div className="absolute right-0 mt-1 w-36 bg-white border border-[#E5E7EB] rounded-xl shadow-lg py-1 z-30 space-y-0.5">
                              <button
                                onClick={(e) => {
                                  e.stopPropagation();
                                  const newTitle = prompt(
                                    'Enter new task title:',
                                    task.title,
                                  );
                                  if (newTitle) {
                                    onRenameTask(task.id, newTitle);
                                  }
                                  setActiveMenuId(null);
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
          className={`flex items-center p-2 rounded-xl hover:bg-[#EAEAE8] cursor-pointer ${collapsed ? 'justify-center p-1.5' : 'justify-between'}`}
        >
          <div className="flex items-center gap-2.5 overflow-hidden">
            <div className="w-6.2 h-6.2 rounded-full bg-[#E5E7EB] text-[#374151] flex items-center justify-center font-bold text-xs shrink-0">
              B
            </div>
            {!collapsed && (
              <div className="overflow-hidden">
                <p className="text-xs font-semibold text-[#171717] truncate">
                  BrainSoft
                </p>
                <p className="text-[10px] text-[#6B7280] truncate">
                  Pro Workspace
                </p>
              </div>
            )}
          </div>
          {!collapsed && (
            <span className="text-[#6B7280] text-xs font-bold">^</span>
          )}
        </div>
      </div>
    </aside>
  );
};
