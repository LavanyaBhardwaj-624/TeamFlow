import React, { useState } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Modal } from '@/components/ui/Modal';
import { Input } from '@/components/ui/Input';
import { Textarea } from '@/components/ui/Textarea';
import { Select } from '@/components/ui/Select';
import { Button } from '@/components/ui/Button';
import { createMessageTaskSchema, createTaskSchema, CreateTaskFormValues } from '../schemas';
import { taskService } from '@/services/task.service';
import type { ChatTaskDraft } from '@/services/chat.service';
import { workspaceService } from '@/services/workspace.service';
import { useAuthStore } from '@/modules/auth/useAuthStore';
import { useWorkspaceStore } from '@/modules/workspace/useWorkspaceStore';

interface CreateTaskModalProps {
  isOpen: boolean;
  onClose: () => void;
  defaultStatus?: 'TODO' | 'IN_PROGRESS' | 'DONE';
  messageDraft?: ChatTaskDraft & { messageId: string; workspaceId: string; sourceText?: string };
  onCreated?: () => void;
}

export const CreateTaskModal: React.FC<CreateTaskModalProps> = ({
  isOpen,
  onClose,
  messageDraft,
  onCreated,
}) => {
  const queryClient = useQueryClient();
  const { user } = useAuthStore();
  const { activeWorkspaceId } = useWorkspaceStore();
  const workspaceId = messageDraft?.workspaceId ?? activeWorkspaceId;
  const [assigneeSearch, setAssigneeSearch] = useState('');

  const { data: membersData } = useQuery({
    queryKey: ['workspace-members', workspaceId],
    queryFn: () => workspaceService.getWorkspaceMembers(workspaceId as string),
    enabled: isOpen && Boolean(workspaceId),
  });
  const users = membersData?.data || [];

  const {
    control,
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<CreateTaskFormValues>({
    resolver: zodResolver(messageDraft ? createMessageTaskSchema : createTaskSchema),
    defaultValues: {
      title: messageDraft?.title ?? '',
      description: messageDraft?.description ?? '',
      priority: 'MEDIUM',
      dueDate: messageDraft ? messageDraft.dueDate ?? '' : new Date(Date.now() + 7 * 86400000).toISOString().split('T')[0],
      assigneeId: messageDraft ? messageDraft.assigneeId ?? '' : user?.id || '',
      tagsString: messageDraft ? '' : 'Design, Frontend',
    },
  });

  const mutation = useMutation({
    mutationFn: (values: CreateTaskFormValues) => {
      const tags = values.tagsString
        ? values.tagsString.split(',').map((t) => t.trim()).filter(Boolean)
        : ['General'];

      if (!workspaceId || !user?.id) throw new Error('Select a workspace and sign in before creating a task.');
      return taskService.createTask({
        title: values.title,
        description: values.description,
        priority: values.priority,
        dueDate: values.dueDate ? new Date(values.dueDate).toISOString() : undefined,
        tags,
        workspaceId,
        creatorId: user.id,
        assigneeId: values.assigneeId,
        sourceMessageId: messageDraft?.messageId,
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['tasks', workspaceId] });
      queryClient.invalidateQueries({ queryKey: ['activities'] });
      reset();
      onCreated?.();
      onClose();
    },
  });

  const onSubmit = (values: CreateTaskFormValues) => {
    mutation.mutate(values);
  };

  const formTitle = messageDraft ? 'Create task from message' : 'Create New Task';
  const formDescription = messageDraft?.mode === 'ai'
    ? 'Review the suggested task before creating it.'
    : messageDraft
      ? 'Fill in the task details before creating it.'
      : 'Add a task to the current workspace sprint board.';

  return (
    <Modal
      isOpen={isOpen}
      onClose={mutation.isPending ? () => {} : onClose}
      showCloseButton={!mutation.isPending}
      title={formTitle}
      description={formDescription}
      maxWidth="md"
    >
      {!workspaceId && <p className="rounded-md bg-amber-500/10 p-3 text-xs text-amber-700">Select or create a workspace first.</p>}
      <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
        {messageDraft?.sourceText && (
          <details className="rounded-md border border-line bg-surface-secondary/40 p-3 text-xs text-ink-muted">
            <summary className="cursor-pointer font-medium text-ink">Source message</summary>
            <p className="mt-2 whitespace-pre-wrap break-words">{messageDraft.sourceText}</p>
          </details>
        )}
        {messageDraft && messageDraft.possibleDuplicates.length > 0 && (
          <div className="rounded-md border border-amber-500/30 bg-amber-500/10 p-3 text-xs text-ink">
            <p className="font-semibold">Possible duplicate tasks</p>
            <ul className="mt-1 list-disc space-y-1 pl-4">
              {messageDraft.possibleDuplicates.map((task) => <li key={task.id}>{task.title}</li>)}
            </ul>
          </div>
        )}
        <Input
          label="Task Title"
          placeholder="e.g. Implement distributed rate limiter"
          error={errors.title?.message}
          {...register('title')}
        />

        <Textarea
          label="Description"
          placeholder="Provide technical context, requirements, or acceptance criteria..."
          error={errors.description?.message}
          rows={3}
          {...register('description')}
        />

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <Select
            label="Priority"
            error={errors.priority?.message}
            {...register('priority')}
          >
            <option value="LOW">Low</option>
            <option value="MEDIUM">Medium</option>
            <option value="HIGH">High</option>
            <option value="URGENT">Urgent</option>
          </Select>

          <Input
            label={messageDraft ? 'Due Date (optional)' : 'Due Date'}
            type="date"
            error={errors.dueDate?.message}
            {...register('dueDate')}
          />
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <Controller
            control={control}
            name="assigneeId"
            render={({ field }) => {
              const search = assigneeSearch.trim().toLowerCase();
              const filteredUsers = users.filter((candidate) => candidate.id === field.value ||
                `${candidate.name} ${candidate.email}`.toLowerCase().includes(search));
              return (
                <Select label="Assignee" error={errors.assigneeId?.message} {...field}>
                  <option value="">Select an assignee</option>
                  {filteredUsers.map((u) => (
                    <option key={u.id} value={u.id}>
                      {u.name} ({u.title || u.email})
                    </option>
                  ))}
                </Select>
              );
            }}
          />

          <Input label="Find assignee" placeholder="Search by name or email" value={assigneeSearch} onChange={(event) => setAssigneeSearch(event.target.value)} />

          <Input
            className="sm:col-span-2"
            label="Tags (comma-separated)"
            placeholder="Frontend, API, Bug"
            error={errors.tagsString?.message}
            {...register('tagsString')}
          />
        </div>

        {mutation.isError && <p role="alert" className="text-xs text-red-600 dark:text-red-400">{mutation.error.message}</p>}
        <div className="mt-6 flex items-center justify-end gap-2.5 pt-3 border-t border-line">
          <Button type="button" variant="ghost" onClick={onClose} disabled={mutation.isPending}>
            Cancel
          </Button>
          <Button type="submit" isLoading={mutation.isPending} disabled={!workspaceId || !user?.id}>
            Create Task
          </Button>
        </div>
      </form>
    </Modal>
  );
};

