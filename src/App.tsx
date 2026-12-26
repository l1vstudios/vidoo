import React, { useEffect, useState } from 'react';
import { Sidebar } from './components/Sidebar';
import { MainArea } from './components/MainArea';
import { PickYourEngine } from './components/PickYourEngine';
import { Channels } from './components/Channels';
import { VidooApi } from './components/VidooApi';
import { Pricing } from './components/Pricing';
import { WorkspaceModal } from './components/WorkspaceModal';
import { FlowJobMonitor } from './components/FlowJobMonitor';
import { VidooScheduler } from './components/VidooScheduler';
import { TaskItem, ProjectItem } from './types';
import { api } from './lib/api';

interface StoredTask {
  id: string;
  title: string;
  runId: string | null;
  workspaceId: string | null;
  workspaceName: string | null;
}

function errorText(error: unknown) {
  return error instanceof Error ? error.message : 'Permintaan gagal.';
}

export const App: React.FC = () => {
  const [collapsed, setCollapsed] = useState(false);
  const [activeNav, setActiveNav] = useState('task');
  const [activeTaskId, setActiveTaskId] = useState('');
  const [activeWorkspaceId, setActiveWorkspaceId] = useState<string | null>(
    null,
  );
  const [isWorkspaceModalOpen, setIsWorkspaceModalOpen] = useState(false);
  const [projects, setProjects] = useState<ProjectItem[]>([]);
  const [tasks, setTasks] = useState<TaskItem[]>([]);

  useEffect(() => {
    let stopped = false;
    let timer: number | undefined;
    const load = async () => {
      try {
        const [workspaces, storedTasks] = await Promise.all([
          api<ProjectItem[]>('/workspaces'),
          api<StoredTask[]>('/tasks'),
        ]);
        if (stopped) return;
        setProjects(workspaces);
        setTasks(
          storedTasks.map((task) => ({
            id: task.id,
            title: task.title,
            active: false,
            project: task.workspaceName || '',
            runId: task.runId,
            workspaceId: task.workspaceId,
          })),
        );
        setActiveWorkspaceId(workspaces[0]?.id || null);
        setActiveTaskId(storedTasks[0]?.id || '');
        if (timer) window.clearInterval(timer);
      } catch {
        /* Electron may load before Bun finishes starting. */
      }
    };
    void load();
    timer = window.setInterval(load, 1500);
    return () => {
      stopped = true;
      if (timer) window.clearInterval(timer);
    };
  }, []);

  const activeTask = tasks.find((task) => task.id === activeTaskId);
  const report = (error: unknown) => window.alert(errorText(error));

  const handleNewProject = async () => {
    try {
      const workspace = await api<ProjectItem>('/workspaces', {
        method: 'POST',
        body: JSON.stringify({ name: `Workspace ${projects.length + 1}` }),
      });
      setProjects((previous) => [workspace, ...previous]);
      setActiveWorkspaceId(workspace.id);
      setActiveTaskId('');
      setActiveNav('task');
    } catch (error) {
      report(error);
    }
  };

  const handleNewTask = async () => {
    try {
      const task = await api<StoredTask>('/tasks', {
        method: 'POST',
        body: JSON.stringify({ title: 'New Storyboard', workspaceId: activeWorkspaceId }),
      });
      setTasks((previous) => [
        {
          id: task.id,
          title: 'New Storyboard',
          active: true,
          project:
            projects.find((project) => project.id === activeWorkspaceId)
              ?.name || '',
          runId: null,
          workspaceId: activeWorkspaceId,
        },
        ...previous,
      ]);
      setActiveTaskId(task.id);
      setActiveNav('task');
    } catch (error) {
      report(error);
    }
  };

  const handleDeleteProject = async (id: string) => {
    try {
      const res = await api<{ ok?: boolean }>(`/workspaces/${id}`, { method: 'DELETE' });
      setProjects((previous) =>
        previous.filter((project) => project.id !== id),
      );
      setTasks((previous) =>
        previous.map((task) =>
          task.workspaceId === id
            ? { ...task, workspaceId: null, project: '' }
            : task,
        ),
      );
      if (activeWorkspaceId === id) setActiveWorkspaceId(null);
    } catch (error) {
      report(error);
    }
  };

  const handleDeleteTask = async (id: string) => {
    try {
      await api<{ ok?: boolean }>(`/tasks/${id}`, { method: 'DELETE' });
      setTasks((previous) => previous.filter((task) => task.id !== id));
      if (activeTaskId === id)
        setActiveTaskId(tasks.find((task) => task.id !== id)?.id || '');
    } catch (error) {
      report(error);
    }
  };

  const handleRenameProject = async (id: string, name: string) => {
    try {
      await api(`/workspaces/${id}`, {
        method: 'PATCH',
        body: JSON.stringify({ name }),
      });
      setProjects((previous) =>
        previous.map((project) =>
          project.id === id ? { ...project, name } : project,
        ),
      );
      setTasks((previous) =>
        previous.map((task) =>
          task.workspaceId === id ? { ...task, project: name } : task,
        ),
      );
    } catch (error) {
      report(error);
    }
  };

  const handleRenameTask = async (id: string, title: string) => {
    try {
      await api(`/tasks/${id}`, {
        method: 'PATCH',
        body: JSON.stringify({ title }),
      });
      setTasks((previous) =>
        previous.map((task) => (task.id === id ? { ...task, title } : task)),
      );
    } catch (error) {
      report(error);
    }
  };

  const handleSubmitPrompt = (
    brief: string,
    _model: string,
    runId: string,
    taskId: string,
  ) => {
    const title = brief.slice(0, 30) + (brief.length > 30 ? '...' : '');
    setTasks((previous) => {
      const existing = previous.find((task) => task.id === taskId);
      const updated: TaskItem = {
        id: taskId,
        title,
        active: true,
        project:
          existing?.project ||
          projects.find((project) => project.id === activeWorkspaceId)?.name ||
          '',
        runId,
        workspaceId: existing?.workspaceId || activeWorkspaceId,
      };
      return [
        updated,
        ...previous
          .filter((task) => task.id !== taskId)
          .map((task) => ({ ...task, active: false })),
      ];
    });
    setActiveTaskId(taskId);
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
        onSelectTask={(id) => {
          setActiveTaskId(id);
          const task = tasks.find((t) => t.id === id);
          if (task && task.workspaceId) {
            setActiveWorkspaceId(task.workspaceId);
          }
          setActiveNav('task');
        }}
        projects={projects}
        activeProjectId={activeWorkspaceId}
        onSelectProject={(id) => {
          setActiveWorkspaceId(id);
          setActiveTaskId('');
          setActiveNav('task');
        }}
        onNewProject={handleNewProject}
        onNewTask={handleNewTask}
        onDeleteProject={handleDeleteProject}
        onDeleteTask={handleDeleteTask}
        onRenameProject={handleRenameProject}
        onRenameTask={handleRenameTask}
      />
      {activeNav === 'channels' ? (
        <Channels onOpenWorkspaceModal={() => setIsWorkspaceModalOpen(true)} />
      ) : activeNav === 'flow-monitor' ? (
        <FlowJobMonitor />
      ) : activeNav === 'scheduler' ? (
        <VidooScheduler />
      ) : activeNav === 'vidoo-api' ? (
        <VidooApi onOpenWorkspaceModal={() => setIsWorkspaceModalOpen(true)} />
      ) : activeNav === 'pricing' ? (
        <Pricing onOpenWorkspaceModal={() => setIsWorkspaceModalOpen(true)} />
      ) : activeNav === 'plugin' ? (
        <PickYourEngine
          onOpenWorkspaceModal={() => setIsWorkspaceModalOpen(true)}
        />
      ) : (
        <MainArea
          onOpenWorkspaceModal={() => setIsWorkspaceModalOpen(true)}
          onSubmitPrompt={handleSubmitPrompt}
          activeRunId={activeTask?.runId || null}
          draftTaskId={activeTask && !activeTask.runId ? activeTask.id : null}
          workspaceId={activeTask?.workspaceId || activeWorkspaceId}
        />
      )}
      <WorkspaceModal
        isOpen={isWorkspaceModalOpen}
        onClose={() => setIsWorkspaceModalOpen(false)}
        workspaceName={
          projects.find((project) => project.id === activeWorkspaceId)?.name ||
          null
        }
      />
    </div>
  );
};

export default App;
