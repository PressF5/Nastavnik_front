import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import {
  mentorshipProgramApi,
  professionalDeficitApi,
  programDocumentApi,
  programEventApi,
  programTaskApi,
  programTaskCommentApi,
  programTaskMaterialApi,
} from "@/lib/mentorship-program-api";

import type {
  AddProgramEventRequest,
  CompleteMentorshipProgramRequest,
  CreateMentorshipProgramRequest,
  CreateProgramTaskCommentRequest,
  CreateProgramTaskRequest,
  ReviewMentorshipProgramRequest,
  ReviewProfessionalDeficitRequest,
  ReviewProgramTaskRequest,
  SaveProfessionalDeficitRequest,
  SaveProgramTaskMaterialRequest,
  UpdateMentorshipProgramRequest,
  UpdateProgramEventRequest,
  UpdateProgramTaskRequest,
  UpdateProgramTaskResultRequest,
} from "@/types/mentorship-program";

// Ключи запросов

export const mentorshipProgramKeys = {
  all: ["mentorship-programs"] as const,

  program: (mentorshipId: number) =>
    [...mentorshipProgramKeys.all, "mentorship", mentorshipId] as const,

  history: (programId: number) =>
    [...mentorshipProgramKeys.all, programId, "history"] as const,

  approvals: (programId: number) =>
    [...mentorshipProgramKeys.all, programId, "approvals"] as const,

  deficits: (programId: number) =>
    [...mentorshipProgramKeys.all, programId, "deficits"] as const,

  deficitReviews: (programId: number, deficitId: number) =>
    [
      ...mentorshipProgramKeys.all,
      programId,
      "deficits",
      deficitId,
      "reviews",
    ] as const,

  tasks: (programId: number) =>
    [...mentorshipProgramKeys.all, programId, "tasks"] as const,

  stageTasks: (programId: number, stageId: number) =>
    [
      ...mentorshipProgramKeys.all,
      programId,
      "stages",
      stageId,
      "tasks",
    ] as const,

  comments: (programId: number, taskId: number) =>
    [
      ...mentorshipProgramKeys.all,
      programId,
      "tasks",
      taskId,
      "comments",
    ] as const,

  materials: (programId: number, taskId: number) =>
    [
      ...mentorshipProgramKeys.all,
      programId,
      "tasks",
      taskId,
      "materials",
    ] as const,

  events: (programId: number) =>
    [...mentorshipProgramKeys.all, programId, "events"] as const,

  availableEvents: (programId: number) =>
    [...mentorshipProgramKeys.all, programId, "events", "available"] as const,

  documents: (programId: number) =>
    [...mentorshipProgramKeys.all, programId, "documents"] as const,
};

// Вспомогательная инвалидация
async function invalidateProgram(
  queryClient: ReturnType<typeof useQueryClient>,
  programId: number,
) {
  await Promise.all([
    queryClient.invalidateQueries({
      queryKey: [...mentorshipProgramKeys.all, programId],
    }),
    queryClient.invalidateQueries({
      queryKey: mentorshipProgramKeys.all,
    }),
  ]);
}

// Обновляет общий список задач и списки задач по этапам.
async function invalidateProgramTasks(
  queryClient: ReturnType<typeof useQueryClient>,
  programId: number,
) {
  await Promise.all([
    queryClient.invalidateQueries({
      queryKey: mentorshipProgramKeys.tasks(programId),
    }),
    queryClient.invalidateQueries({
      queryKey: [...mentorshipProgramKeys.all, programId, "stages"],
    }),
    queryClient.invalidateQueries({
      queryKey: mentorshipProgramKeys.history(programId),
    }),
  ]);
}

// ППН

export function useMentorshipProgram(mentorshipId: number, enabled = true) {
  return useQuery({
    queryKey: mentorshipProgramKeys.program(mentorshipId),
    queryFn: () => mentorshipProgramApi.getByMentorship(mentorshipId),
    enabled: enabled && mentorshipId > 0,
    retry: (failureCount, error) => {
      // Отсутствующая ППН — допустимое состояние до её создания.
      if (error instanceof Error && "status" in error && error.status === 404) {
        return false;
      }

      return failureCount < 1;
    },
  });
}

export function useCreateMentorshipProgram() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (variables: {
      mentorshipId: number;
      request: CreateMentorshipProgramRequest;
    }) =>
      mentorshipProgramApi.create(variables.mentorshipId, variables.request),

    onSuccess: async (_, variables) => {
      await queryClient.invalidateQueries({
        queryKey: mentorshipProgramKeys.program(variables.mentorshipId),
      });
    },
  });
}

export function useUpdateMentorshipProgram() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (variables: {
      programId: number;
      mentorshipId: number;
      request: UpdateMentorshipProgramRequest;
    }) => mentorshipProgramApi.update(variables.programId, variables.request),

    onSuccess: async (_, variables) => {
      await queryClient.invalidateQueries({
        queryKey: mentorshipProgramKeys.program(variables.mentorshipId),
      });

      await invalidateProgram(queryClient, variables.programId);
    },
  });
}

export function useSubmitMentorshipProgramForApproval() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (programId: number) =>
      mentorshipProgramApi.submitForApproval(programId),

    onSuccess: async (_, programId) => {
      await invalidateProgram(queryClient, programId);
      await queryClient.invalidateQueries({
        queryKey: mentorshipProgramKeys.approvals(programId),
      });
    },
  });
}

export function useReviewMentorshipProgram() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (variables: {
      programId: number;
      request: ReviewMentorshipProgramRequest;
    }) => mentorshipProgramApi.review(variables.programId, variables.request),

    onSuccess: async (_, variables) => {
      await invalidateProgram(queryClient, variables.programId);
      await queryClient.invalidateQueries({
        queryKey: mentorshipProgramKeys.approvals(variables.programId),
      });
    },
  });
}

export function useCompleteMentorshipProgram() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (variables: {
      programId: number;
      request: CompleteMentorshipProgramRequest;
    }) => mentorshipProgramApi.complete(variables.programId, variables.request),

    onSuccess: async (_, variables) => {
      await invalidateProgram(queryClient, variables.programId);
      await queryClient.invalidateQueries({
        queryKey: mentorshipProgramKeys.documents(variables.programId),
      });
    },
  });
}

// История и согласования

export function useProgramHistory(programId: number, enabled = true) {
  return useQuery({
    queryKey: mentorshipProgramKeys.history(programId),
    queryFn: () => mentorshipProgramApi.getHistory(programId),
    enabled: enabled && programId > 0,
  });
}

export function useProgramApprovals(programId: number, enabled = true) {
  return useQuery({
    queryKey: mentorshipProgramKeys.approvals(programId),
    queryFn: () => mentorshipProgramApi.getApprovals(programId),
    enabled: enabled && programId > 0,
  });
}

// Профессиональные дефициты

export function useProfessionalDeficits(programId: number, enabled = true) {
  return useQuery({
    queryKey: mentorshipProgramKeys.deficits(programId),
    queryFn: () => professionalDeficitApi.getAll(programId),
    enabled: enabled && programId > 0,
  });
}

export function useCreateProfessionalDeficit() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (variables: {
      programId: number;
      request: SaveProfessionalDeficitRequest;
    }) => professionalDeficitApi.create(variables.programId, variables.request),

    onSuccess: async (_, variables) => {
      await invalidateProgram(queryClient, variables.programId);
      await queryClient.invalidateQueries({
        queryKey: mentorshipProgramKeys.deficits(variables.programId),
      });
    },
  });
}

export function useUpdateProfessionalDeficit() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (variables: {
      programId: number;
      deficitId: number;
      request: SaveProfessionalDeficitRequest;
    }) =>
      professionalDeficitApi.update(
        variables.programId,
        variables.deficitId,
        variables.request,
      ),

    onSuccess: async (_, variables) => {
      await Promise.all([
        queryClient.invalidateQueries({
          queryKey: mentorshipProgramKeys.deficits(variables.programId),
        }),
        invalidateProgramTasks(queryClient, variables.programId),
      ]);
    },
  });
}

export function useProfessionalDeficitReviews(
  programId: number,
  deficitId: number,
  enabled = true,
) {
  return useQuery({
    queryKey: mentorshipProgramKeys.deficitReviews(programId, deficitId),
    queryFn: () => professionalDeficitApi.getReviews(programId, deficitId),
    enabled: enabled && programId > 0 && deficitId > 0,
  });
}

export function useReviewProfessionalDeficit() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (variables: {
      programId: number;
      deficitId: number;
      request: ReviewProfessionalDeficitRequest;
    }) =>
      professionalDeficitApi.review(
        variables.programId,
        variables.deficitId,
        variables.request,
      ),

    onSuccess: async (_, variables) => {
      await Promise.all([
        queryClient.invalidateQueries({
          queryKey: mentorshipProgramKeys.deficits(variables.programId),
        }),
        queryClient.invalidateQueries({
          queryKey: mentorshipProgramKeys.deficitReviews(
            variables.programId,
            variables.deficitId,
          ),
        }),
        invalidateProgramTasks(queryClient, variables.programId),
      ]);
    },
  });
}

// Задачи

export function useProgramTasks(programId: number, enabled = true) {
  return useQuery({
    queryKey: mentorshipProgramKeys.tasks(programId),
    queryFn: () => programTaskApi.getAll(programId),
    enabled: enabled && programId > 0,
  });
}

export function useProgramStageTasks(
  programId: number,
  stageId: number,
  enabled = true,
) {
  return useQuery({
    queryKey: mentorshipProgramKeys.stageTasks(programId, stageId),
    queryFn: () => programTaskApi.getByStage(programId, stageId),
    enabled: enabled && programId > 0 && stageId > 0,
  });
}

export function useCreateProgramTask() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (variables: {
      programId: number;
      stageId: number;
      request: CreateProgramTaskRequest;
    }) =>
      programTaskApi.create(
        variables.programId,
        variables.stageId,
        variables.request,
      ),

    onSuccess: async (_, variables) => {
      await invalidateProgramTasks(queryClient, variables.programId);
    },
  });
}

export function useUpdateProgramTask() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (variables: {
      programId: number;
      taskId: number;
      request: UpdateProgramTaskRequest;
    }) =>
      programTaskApi.update(
        variables.programId,
        variables.taskId,
        variables.request,
      ),

    onSuccess: async (_, variables) => {
      await invalidateProgramTasks(queryClient, variables.programId);
    },
  });
}

export function useUpdateProgramTaskResult() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (variables: {
      programId: number;
      taskId: number;
      request: UpdateProgramTaskResultRequest;
    }) =>
      programTaskApi.updateResult(
        variables.programId,
        variables.taskId,
        variables.request,
      ),

    onSuccess: async (_, variables) => {
      await invalidateProgramTasks(queryClient, variables.programId);
    },
  });
}

export function useSubmitProgramTask() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (variables: { programId: number; taskId: number }) =>
      programTaskApi.submit(variables.programId, variables.taskId),

    onSuccess: async (_, variables) => {
      await invalidateProgramTasks(queryClient, variables.programId);
    },
  });
}

export function useReviewProgramTask() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (variables: {
      programId: number;
      taskId: number;
      request: ReviewProgramTaskRequest;
    }) =>
      programTaskApi.review(
        variables.programId,
        variables.taskId,
        variables.request,
      ),

    onSuccess: async (_, variables) => {
      await invalidateProgramTasks(queryClient, variables.programId);
    },
  });
}

// Комментарии

export function useProgramTaskComments(
  programId: number,
  taskId: number,
  enabled = true,
) {
  return useQuery({
    queryKey: mentorshipProgramKeys.comments(programId, taskId),
    queryFn: () => programTaskCommentApi.getAll(programId, taskId),
    enabled: enabled && programId > 0 && taskId > 0,
  });
}

export function useCreateProgramTaskComment() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (variables: {
      programId: number;
      taskId: number;
      request: CreateProgramTaskCommentRequest;
    }) =>
      programTaskCommentApi.create(
        variables.programId,
        variables.taskId,
        variables.request,
      ),

    onSuccess: async (_, variables) => {
      await queryClient.invalidateQueries({
        queryKey: mentorshipProgramKeys.comments(
          variables.programId,
          variables.taskId,
        ),
      });
    },
  });
}

// Материалы

export function useProgramTaskMaterials(
  programId: number,
  taskId: number,
  enabled = true,
) {
  return useQuery({
    queryKey: mentorshipProgramKeys.materials(programId, taskId),
    queryFn: () => programTaskMaterialApi.getAll(programId, taskId),
    enabled: enabled && programId > 0 && taskId > 0,
  });
}

export function useCreateProgramTaskMaterial() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (variables: {
      programId: number;
      taskId: number;
      request: SaveProgramTaskMaterialRequest;
    }) =>
      programTaskMaterialApi.create(
        variables.programId,
        variables.taskId,
        variables.request,
      ),

    onSuccess: async (_, variables) => {
      await queryClient.invalidateQueries({
        queryKey: mentorshipProgramKeys.materials(
          variables.programId,
          variables.taskId,
        ),
      });
      await queryClient.invalidateQueries({
        queryKey: mentorshipProgramKeys.history(variables.programId),
      });
    },
  });
}

export function useUpdateProgramTaskMaterial() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (variables: {
      programId: number;
      taskId: number;
      materialId: number;
      request: SaveProgramTaskMaterialRequest;
    }) =>
      programTaskMaterialApi.update(
        variables.programId,
        variables.taskId,
        variables.materialId,
        variables.request,
      ),

    onSuccess: async (_, variables) => {
      await queryClient.invalidateQueries({
        queryKey: mentorshipProgramKeys.materials(
          variables.programId,
          variables.taskId,
        ),
      });
      await queryClient.invalidateQueries({
        queryKey: mentorshipProgramKeys.history(variables.programId),
      });
    },
  });
}

export function useDeleteProgramTaskMaterial() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (variables: {
      programId: number;
      taskId: number;
      materialId: number;
    }) =>
      programTaskMaterialApi.delete(
        variables.programId,
        variables.taskId,
        variables.materialId,
      ),

    onSuccess: async (_, variables) => {
      await queryClient.invalidateQueries({
        queryKey: mentorshipProgramKeys.materials(
          variables.programId,
          variables.taskId,
        ),
      });
      await queryClient.invalidateQueries({
        queryKey: mentorshipProgramKeys.history(variables.programId),
      });
    },
  });
}

// Мероприятия

export function useProgramEvents(programId: number, enabled = true) {
  return useQuery({
    queryKey: mentorshipProgramKeys.events(programId),
    queryFn: () => programEventApi.getAll(programId),
    enabled: enabled && programId > 0,
  });
}

export function useAvailableProgramEvents(programId: number, enabled = true) {
  return useQuery({
    queryKey: mentorshipProgramKeys.availableEvents(programId),
    queryFn: () => programEventApi.getAvailable(programId),
    enabled: enabled && programId > 0,
  });
}

export function useAddProgramEvent() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (variables: {
      programId: number;
      request: AddProgramEventRequest;
    }) => programEventApi.add(variables.programId, variables.request),

    onSuccess: async (_, variables) => {
      await queryClient.invalidateQueries({
        queryKey: mentorshipProgramKeys.events(variables.programId),
      });
      await queryClient.invalidateQueries({
        queryKey: mentorshipProgramKeys.availableEvents(variables.programId),
      });
      await queryClient.invalidateQueries({
        queryKey: mentorshipProgramKeys.history(variables.programId),
      });
    },
  });
}

export function useUpdateProgramEvent() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (variables: {
      programId: number;
      programEventId: number;
      request: UpdateProgramEventRequest;
    }) =>
      programEventApi.update(
        variables.programId,
        variables.programEventId,
        variables.request,
      ),

    onSuccess: async (_, variables) => {
      await Promise.all([
        queryClient.invalidateQueries({
          queryKey: mentorshipProgramKeys.events(variables.programId),
        }),
        invalidateProgramTasks(queryClient, variables.programId),
      ]);
    },
  });
}

export function useDeleteProgramEvent() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (variables: { programId: number; programEventId: number }) =>
      programEventApi.delete(variables.programId, variables.programEventId),

    onSuccess: async (_, variables) => {
      await Promise.all([
        queryClient.invalidateQueries({
          queryKey: mentorshipProgramKeys.events(variables.programId),
        }),
        queryClient.invalidateQueries({
          queryKey: mentorshipProgramKeys.availableEvents(variables.programId),
        }),
        invalidateProgramTasks(queryClient, variables.programId),
      ]);
    },
  });
}

export function useAddProgramEventToTask() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (variables: {
      programId: number;
      taskId: number;
      programEventId: number;
    }) =>
      programEventApi.addToTask(
        variables.programId,
        variables.taskId,
        variables.programEventId,
      ),

    onSuccess: async (_, variables) => {
      await invalidateProgramTasks(queryClient, variables.programId);
    },
  });
}

export function useRemoveProgramEventFromTask() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (variables: {
      programId: number;
      taskId: number;
      programEventId: number;
    }) =>
      programEventApi.removeFromTask(
        variables.programId,
        variables.taskId,
        variables.programEventId,
      ),

    onSuccess: async (_, variables) => {
      await invalidateProgramTasks(queryClient, variables.programId);
    },
  });
}

// PDF

export function useProgramDocumentHistory(programId: number, enabled = true) {
  return useQuery({
    queryKey: mentorshipProgramKeys.documents(programId),
    queryFn: () => programDocumentApi.getHistory(programId),
    enabled: enabled && programId > 0,
  });
}

export function useGenerateProgramDocument() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (programId: number) => programDocumentApi.getPdf(programId),

    onSuccess: async (_, programId) => {
      await queryClient.invalidateQueries({
        queryKey: mentorshipProgramKeys.documents(programId),
      });
    },
  });
}
