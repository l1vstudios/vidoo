import React, { useState } from 'react';
import { Sidebar } from './components/Sidebar';
import { MainArea } from './components/MainArea';
import { PickYourEngine } from './components/PickYourEngine';
import { Channels } from './components/Channels';
import { VidooApi } from './components/VidooApi';
import { WorkspaceModal } from './components/WorkspaceModal';
import { TaskItem, ProjectItem } from './types';

export const App: React.FC = () => {
  const [collapsed, setCollapsed] = useState(false);
  const [activeNav, setActiveNav] = useState('task');
  const [activeTaskId, setActiveTaskId] = useState('t1');
  const [isWorkspaceModalOpen, setIsWorkspaceModalOpen] = useState(false);

  const [projects, setProjects] = useState<ProjectItem[]>([
    { id: 'p1', name: 'Cinematic Teaser v2' },
    { id: 'p2', name: 'Financial Q4 Report' },
    { id: 'p3', name: 'React UI System' },
  ]);

  const [tasks, setTasks] = useState<TaskItem[]>([
    {
      id: 't1',
      title: 'Generate 4K Video Teaser',
      active: true,
      project: 'Cinematic Teaser v2',
    },
    {
      id: 't2',
      title: 'Summarize Q4 PDF Report',
      active: false,
      project: 'Financial Q4 Report',
    },
    {
      id: 't3',
      title: 'Design Modular Components',
      active: false,
      project: 'React UI System',
    },
    {
      id: 't4',
      title: 'Export Storyboard Deck',
      active: false,
      project: 'Cinematic Teaser v2',
    },
  ]);

  const handleNewProject = () => {
    const name = prompt('Enter new workspace name:');
    if (name) {
      setProjects((prev) => [...prev, { id: `p_${Date.now()}`, name }]);
    }
  };

  const handleNewTask = () => {
    const title = prompt('Enter new task title:');
    if (title) {
      const newTask: TaskItem = {
        id: `t_${Date.now()}`,
        title,
        active: true,
        project: projects[0]?.name || 'General',
      };
      setTasks((prev) =>
        prev.map((t) => ({ ...t, active: false })).concat(newTask),
      );
      setActiveTaskId(newTask.id);
    }
  };

  const handleDeleteProject = (id: string) => {
    setProjects((prev) => prev.filter((p) => p.id !== id));
  };

  const handleDeleteTask = (id: string) => {
    setTasks((prev) => prev.filter((t) => t.id !== id));
    if (activeTaskId === id) {
      const remaining = tasks.filter((t) => t.id !== id);
      if (remaining.length > 0) {
        setActiveTaskId(remaining[0].id);
      }
    }
  };

  const handleRenameProject = (id: string, newName: string) => {
    setProjects((prev) =>
      prev.map((p) => (p.id === id ? { ...p, name: newName } : p)),
    );
  };

  const handleRenameTask = (id: string, newTitle: string) => {
    setTasks((prev) =>
      prev.map((t) => (t.id === id ? { ...t, title: newTitle } : t)),
    );
  };

  const handleSelectTask = (id: string) => {
    setActiveTaskId(id);
    setTasks((prev) => prev.map((t) => ({ ...t, active: t.id === id })));
  };

  const handleSubmitPrompt = (prompt: string, model: string) => {
    console.log('Prompt submitted:', { prompt, model, activeTaskId });
    setTasks((prev) =>
      prev.map((t) => {
        if (t.id === activeTaskId) {
          return {
            ...t,
            title: prompt.slice(0, 30) + (prompt.length > 30 ? '...' : ''),
          };
        }
        return t;
      }),
    );
  };

  return (
    <div className="flex h-screen w-screen overflow-hidden bg-white text-[#171717]">
      <Sidebar
        collapsed={collapsed}
        onToggleCollapse={() => setCollapsed(!collapsed)}
        activeNav={activeNav}
        onSelectNav={setActiveNav}
        tasks={tasks}
        activeTaskId={activeTaskId}
        onSelectTask={handleSelectTask}
        projects={projects}
        onNewProject={handleNewProject}
        onNewTask={handleNewTask}
        onDeleteProject={handleDeleteProject}
        onDeleteTask={handleDeleteTask}
        onRenameProject={handleRenameProject}
        onRenameTask={handleRenameTask}
      />
      {activeNav === 'channels' ? (
        <Channels onOpenWorkspaceModal={() => setIsWorkspaceModalOpen(true)} />
      ) : activeNav === 'vidoo-api' ? (
        <VidooApi onOpenWorkspaceModal={() => setIsWorkspaceModalOpen(true)} />
      ) : activeNav === 'plugin' ? (
        <PickYourEngine
          onOpenWorkspaceModal={() => setIsWorkspaceModalOpen(true)}
        />
      ) : (
        <MainArea
          onOpenWorkspaceModal={() => setIsWorkspaceModalOpen(true)}
          onSubmitPrompt={handleSubmitPrompt}
        />
      )}
      <WorkspaceModal
        isOpen={isWorkspaceModalOpen}
        onClose={() => setIsWorkspaceModalOpen(false)}
      />
    </div>
  );
};

export default App;
