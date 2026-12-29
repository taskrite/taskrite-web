export type Priority = 'low' | 'medium' | 'high';
export type Status = 'todo' | 'in-progress' | 'done';

export type Todo = {
  id: number;
  title: string;
  description?: string;
  priority: Priority;
  status: Status;
  dueDate?: string;
  tags: string[];
  assignee?: string;
  createdAt: number;
  completedAt?: string | number;
  checklistTotal?: number;
  checklistCompleted?: number;
};

export type SubTodo = {
  id: number;
  todoId: number;
  title: string;
  isCompleted: boolean;
  createdAt: number;
};

export type TodoPayload = {
  title: string;
  description?: string | null;
  priority: Priority;
  status?: Status;
  dueDate?: string | null;
  tags?: string | null;
  assignee?: string | null;
};

/** Field values of the create/edit form; `dueDate` is `YYYY-MM-DD` or empty. */
export type TodoEditorValues = {
  title: string;
  description: string;
  priority: Priority;
  dueDate: string;
  tags: string[];
  status: Status;
};

export type Translator = (key: string, params?: Record<string, string | number>) => string;
