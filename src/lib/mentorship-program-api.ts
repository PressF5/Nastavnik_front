import { apiFetch } from "@/lib/api-client";

import type {
  AddProgramEventRequest,
  CompleteMentorshipProgramRequest,
  CreateMentorshipProgramRequest,
  CreateProgramTaskCommentRequest,
  CreateProgramTaskRequest,
  MentorshipProgram,
  Notification,
  NotificationUnreadCount,
  PageResponse,
  ProfessionalDeficit,
  ProfessionalDeficitReview,
  ProgramApproval,
  ProgramChangeHistory,
  ProgramDocumentGeneration,
  ProgramEvent,
  ProgramEventDetails,
  ProgramTask,
  ProgramTaskComment,
  ProgramTaskEvent,
  ProgramTaskMaterial,
  ReviewMentorshipProgramRequest,
  ReviewProfessionalDeficitRequest,
  ReviewProgramTaskRequest,
  SaveProfessionalDeficitRequest,
  SaveProgramTaskMaterialRequest,
  UpdateMentorshipProgramRequest,
  UpdateProgramEventRequest,
  UpdateProgramTaskRequest,
  UpdateProgramTaskResultRequest,
  NotificationTarget,
} from "@/types/mentorship-program";

const programPath = (programId: number) =>
  `/api/mentorship-programs/${programId}`;

const taskPath = (programId: number, taskId: number) =>
  `${programPath(programId)}/tasks/${taskId}`;

const deficitPath = (programId: number) => `${programPath(programId)}/deficits`;

// ППН

export const mentorshipProgramApi = {
  create: (mentorshipId: number, request: CreateMentorshipProgramRequest) =>
    apiFetch<MentorshipProgram>(
      `/api/mentor/mentorship-assignments/${mentorshipId}/program`,
      {
        method: "POST",
        body: JSON.stringify(request),
      },
    ),

  getByMentorship: (mentorshipId: number) =>
    apiFetch<MentorshipProgram>(
      `/api/mentorship-assignments/${mentorshipId}/program`,
    ),

  update: (programId: number, request: UpdateMentorshipProgramRequest) =>
    apiFetch<MentorshipProgram>(programPath(programId), {
      method: "PUT",
      body: JSON.stringify(request),
    }),

  getHistory: (programId: number) =>
    apiFetch<ProgramChangeHistory[]>(`${programPath(programId)}/history`),

  getApprovals: (programId: number) =>
    apiFetch<ProgramApproval[]>(`${programPath(programId)}/approvals`),

  submitForApproval: (programId: number) =>
    apiFetch<void>(`${programPath(programId)}/submit-for-approval`, {
      method: "POST",
    }),

  review: (programId: number, request: ReviewMentorshipProgramRequest) =>
    apiFetch<void>(`${programPath(programId)}/review`, {
      method: "POST",
      body: JSON.stringify(request),
    }),

  complete: (programId: number, request: CompleteMentorshipProgramRequest) =>
    apiFetch<MentorshipProgram>(`${programPath(programId)}/complete`, {
      method: "POST",
      body: JSON.stringify(request),
    }),
};

// Профессиональные дефициты

export const professionalDeficitApi = {
  getAll: (programId: number) =>
    apiFetch<ProfessionalDeficit[]>(deficitPath(programId)),

  create: (programId: number, request: SaveProfessionalDeficitRequest) =>
    apiFetch<ProfessionalDeficit>(deficitPath(programId), {
      method: "POST",
      body: JSON.stringify(request),
    }),

  update: (
    programId: number,
    deficitId: number,
    request: SaveProfessionalDeficitRequest,
  ) =>
    apiFetch<ProfessionalDeficit>(`${deficitPath(programId)}/${deficitId}`, {
      method: "PUT",
      body: JSON.stringify(request),
    }),

  getReviews: (programId: number, deficitId: number) =>
    apiFetch<ProfessionalDeficitReview[]>(
      `${deficitPath(programId)}/${deficitId}/reviews`,
    ),

  review: (
    programId: number,
    deficitId: number,
    request: ReviewProfessionalDeficitRequest,
  ) =>
    apiFetch<ProfessionalDeficit>(
      `${deficitPath(programId)}/${deficitId}/review`,
      {
        method: "POST",
        body: JSON.stringify(request),
      },
    ),
};

// Задачи

export const programTaskApi = {
  getAll: (programId: number) =>
    apiFetch<ProgramTask[]>(`${programPath(programId)}/tasks`),

  getByStage: (programId: number, stageId: number) =>
    apiFetch<ProgramTask[]>(
      `${programPath(programId)}/stages/${stageId}/tasks`,
    ),

  create: (
    programId: number,
    stageId: number,
    request: CreateProgramTaskRequest,
  ) =>
    apiFetch<ProgramTask>(`${programPath(programId)}/stages/${stageId}/tasks`, {
      method: "POST",
      body: JSON.stringify(request),
    }),

  update: (
    programId: number,
    taskId: number,
    request: UpdateProgramTaskRequest,
  ) =>
    apiFetch<ProgramTask>(`${taskPath(programId, taskId)}`, {
      method: "PUT",
      body: JSON.stringify(request),
    }),

  updateResult: (
    programId: number,
    taskId: number,
    request: UpdateProgramTaskResultRequest,
  ) =>
    apiFetch<ProgramTask>(`${taskPath(programId, taskId)}/result`, {
      method: "PUT",
      body: JSON.stringify(request),
    }),

  submit: (programId: number, taskId: number) =>
    apiFetch<ProgramTask>(`${taskPath(programId, taskId)}/submit`, {
      method: "PATCH",
    }),

  review: (
    programId: number,
    taskId: number,
    request: ReviewProgramTaskRequest,
  ) =>
    apiFetch<ProgramTask>(`${taskPath(programId, taskId)}/review`, {
      method: "POST",
      body: JSON.stringify(request),
    }),
};

// Комментарии к задачам

export const programTaskCommentApi = {
  getAll: (programId: number, taskId: number) =>
    apiFetch<ProgramTaskComment[]>(`${taskPath(programId, taskId)}/comments`),

  create: (
    programId: number,
    taskId: number,
    request: CreateProgramTaskCommentRequest,
  ) =>
    apiFetch<ProgramTaskComment>(`${taskPath(programId, taskId)}/comments`, {
      method: "POST",
      body: JSON.stringify(request),
    }),
};

// Материалы и ссылки задач

export const programTaskMaterialApi = {
  getAll: (programId: number, taskId: number) =>
    apiFetch<ProgramTaskMaterial[]>(`${taskPath(programId, taskId)}/materials`),

  create: (
    programId: number,
    taskId: number,
    request: SaveProgramTaskMaterialRequest,
  ) =>
    apiFetch<ProgramTaskMaterial>(`${taskPath(programId, taskId)}/materials`, {
      method: "POST",
      body: JSON.stringify(request),
    }),

  update: (
    programId: number,
    taskId: number,
    materialId: number,
    request: SaveProgramTaskMaterialRequest,
  ) =>
    apiFetch<ProgramTaskMaterial>(
      `${taskPath(programId, taskId)}/materials/${materialId}`,
      {
        method: "PUT",
        body: JSON.stringify(request),
      },
    ),

  delete: (programId: number, taskId: number, materialId: number) =>
    apiFetch<void>(`${taskPath(programId, taskId)}/materials/${materialId}`, {
      method: "DELETE",
    }),
};

// Мероприятия

export const programEventApi = {
  getAvailable: (programId: number) =>
    apiFetch<ProgramEventDetails[]>(
      `${programPath(programId)}/events/available`,
    ),

  getAll: (programId: number) =>
    apiFetch<ProgramEvent[]>(`${programPath(programId)}/events`),

  add: (programId: number, request: AddProgramEventRequest) =>
    apiFetch<ProgramEvent>(`${programPath(programId)}/events`, {
      method: "POST",
      body: JSON.stringify(request),
    }),

  update: (
    programId: number,
    programEventId: number,
    request: UpdateProgramEventRequest,
  ) =>
    apiFetch<ProgramEvent>(
      `${programPath(programId)}/events/${programEventId}`,
      {
        method: "PUT",
        body: JSON.stringify(request),
      },
    ),

  delete: (programId: number, programEventId: number) =>
    apiFetch<void>(`${programPath(programId)}/events/${programEventId}`, {
      method: "DELETE",
    }),

  addToTask: (programId: number, taskId: number, programEventId: number) =>
    apiFetch<ProgramTaskEvent>(
      `${taskPath(programId, taskId)}/events/${programEventId}`,
      { method: "POST" },
    ),

  removeFromTask: (programId: number, taskId: number, programEventId: number) =>
    apiFetch<void>(`${taskPath(programId, taskId)}/events/${programEventId}`, {
      method: "DELETE",
    }),
};

// PDF и история генераций

export const programDocumentApi = {
  getHistory: (programId: number) =>
    apiFetch<ProgramDocumentGeneration[]>(
      `${programPath(programId)}/documents/history`,
    ),

  getPdf: (programId: number) =>
    apiFetch<Blob>(`${programPath(programId)}/documents/pdf`),
};

// Уведомления

export const notificationApi = {
  getAll: (page = 0, size = 20, unreadOnly = false) =>
    apiFetch<PageResponse<Notification>>("/api/notifications", {
      params: { page, size, unreadOnly },
    }),

  getUnreadCount: () =>
    apiFetch<NotificationUnreadCount>("/api/notifications/unread-count"),

  markAsRead: (notificationId: number) =>
    apiFetch<void>(`/api/notifications/${notificationId}/read`, {
      method: "PATCH",
    }),

  getTarget: (notificationId: number) =>
    apiFetch<NotificationTarget>(`/api/notifications/${notificationId}/target`),

  markAllAsRead: () =>
    apiFetch<void>("/api/notifications/read-all", {
      method: "PATCH",
    }),
};
