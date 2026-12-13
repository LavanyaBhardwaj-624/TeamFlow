import { ApiResponse, PaginatedResponse, Task, TaskPriority, TaskStatus } from '@/types';
import { apiClient , getErrorMessage} from '@/lib/api';
export interface CreateTaskDTO {
  title: string;
  description: string;
  priority: TaskPriority;
  dueDate?: string;
  tags: string[];
  workspaceId: string;
  creatorId: string;
  assigneeId: string;
  sourceMessageId?: string;
}

export interface UpdateTaskDTO {
  title?: string;
  description?: string;
  status?: TaskStatus;
  priority?: TaskPriority;
  dueDate?: string;
  tags?: string[];
  assigneeId?: string;
}

class TaskService {
  /**
   * Future endpoint: GET /api/workspaces/:workspaceId/tasks -> { data: Task[], total: number }
   */
  async getTasksByWorkspace(workspaceId: string | null): Promise<PaginatedResponse<Task>> {
    if (!workspaceId) return { data: [], total: 0 };
    // const tasks = mockTasks.filter((t) => t.workspaceId === workspaceId);
    try{
      const server_response = await apiClient.get(`/api/Task/${workspaceId}/get-tasks`);
      return {
        data: (server_response.data?.data ?? []).map((task: { id: string; title: string; description?: string; status: TaskStatus; priority: TaskPriority; dueAt?: string; tags?: string[]; workspaceId: string; createdBy: string; createdAt?: string; updatedAt?: string; assignees?: Array<{ userId: string }> }) => ({
          ...task,
          description: task.description ?? '',
          dueDate: task.dueAt ?? '',
          creatorId: task.createdBy,
          assigneeId: task.assignees?.[0]?.userId ?? '',
        })),
        total: server_response.data?.data?.length || 0,
    };
    }catch(err){
      throw new Error(getErrorMessage(err , ` Failed to retrieve workspaces tasks`));
    }

  }

  /**
   * Future endpoint: GET /api/tasks/:id -> { data: Task }
   */
  async getTaskById(id: string): Promise<ApiResponse<Task>> {

    try{
    const server_response = await apiClient.get(`/api/Task/${id}`);
      return {
        data: server_response.data?.data,
    };
    }catch(err){
      throw new Error(getErrorMessage(err , ` Failed to retrieve tasks`));
    }
  }

  /**
   * Future endpoint: POST /api/workspaces/:workspaceId/tasks -> { data: Task }
   */
  async createTask(dto: CreateTaskDTO): Promise<ApiResponse<Task>> {
 

    try {
      const server_response = await apiClient.post(`/api/Task/workspace/create` , {
      title: dto.title,
      description: dto.description,
      status: 'TODO',
      priority: dto.priority,
      dueDate: dto.dueDate,
      tags: dto.tags.length > 0 ? dto.tags : ['General'],
      workspaceId: dto.workspaceId,
      creatorId: dto.creatorId,
      assigneeId: dto.assigneeId,
      sourceMessageId: dto.sourceMessageId,
  
      });
      // server_response.data.data also contain the taskAssigned , TaskCreateActivity , TaskAssignedActivity so if need them use
      return {
        data: { ...server_response.data?.data.task, dueDate: server_response.data?.data.task?.dueAt ?? '', creatorId: server_response.data?.data.task?.createdBy, assigneeId: dto.assigneeId },
        message: server_response.data.message
      };
    } catch (err) {
      throw new Error(getErrorMessage(err, 'Failed to create Task. Please try again.'));
    }
  }
  

  /**
   * Future endpoint: PATCH /api/tasks/:id/status -> { data: Task }
   */
  async updateTaskStatus(id: string, newStatus: TaskStatus, userId: string): Promise<ApiResponse<Task>> {


   try{
    const server_response = await apiClient.patch(`/api/Task/${id}/updateTaskStatus`, {
      status: newStatus,
      userId
    })

    return { 
      data:{...server_response.data.data }
    }
  }catch(err){
       throw new Error(getErrorMessage(err, 'Failed to Update task status. Please try again.'));
  }
}

  /**
   * Future endpoint: PATCH /api/tasks/:id -> { data: Task }
   */
  async updateTask(id: string, updates: UpdateTaskDTO, userId: string): Promise<ApiResponse<Task>> {


     //{ title, description, status, priority, dueDate, tags, assigneeId }
    try{
    const server_response = await apiClient.patch(`/api/Task/${id}/updatetask`, {
         title: updates.title,
         description: updates.description,
         status: updates.status,
         priority: updates.priority,
         dueDate: updates.dueDate,
         tags: updates.tags,
         ...(updates.assigneeId ? { assigneeId: updates.assigneeId } : {})
    })

    return { 
      data: server_response.data.data ,
      message: server_response.data.message
    }
  }catch(err){
       throw new Error(getErrorMessage(err, 'Failed to Update task. Please try again.'));
  }
    
  }

  /**
   * Future endpoint: DELETE /api/tasks/:id -> { message: string }
   */
  async deleteTask(id: string, userId: string): Promise<ApiResponse<{ id: string }>> {

    try{
       const server_response = await apiClient.delete(`/api/Task/${id}/Delete` );
       return{
        data: { id },
        message: server_response.data.message
       }
        
    }catch(err){
       throw new Error(getErrorMessage(err, 'Failed to Delete task. Please try again.'));
    }
 
  }
}

export const taskService = new TaskService();

