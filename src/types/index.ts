export interface TaskItem {
  id: string;
  title: string;
  active: boolean;
  project: string;
  runId: string | null;
  workspaceId: string | null;
}

export interface ProjectItem {
  id: string;
  name: string;
}

export interface SkillItem {
  id: string;
  name: string;
  description: string;
  icon: string;
}

export interface ModelItem {
  id: string;
  name: string;
  provider: string;
}

export interface QuickAction {
  id: string;
  label: string;
  iconName: string;
  colorClass: string;
  prompt: string;
}

export interface ExampleCard {
  id: string;
  title: string;
  description: string;
  bgClass: string;
  prompt: string;
}
