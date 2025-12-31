export interface Todo {
    id: string;
    task_name: string;
    description: string;
    status: boolean;
    created_by: string;
    created_at: string;
    updated_by: string;
    updated_at: string;
    deleted_at: string;
    deleted_by: string;
    similarity: number;
  }