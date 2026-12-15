export type ProgramStatus =
  | "DRAFT"
  | "PENDING_MENTEE_APPROVAL"
  | "REVISION_REQUIRED"
  | "IN_PROGRESS"
  | "COMPLETED";

export type ProgramStageType = "ADAPTATION" | "MAIN" | "CONTROL_EVALUATION";

export type ProgramCompletionType = "SUCCESSFUL" | "EARLY_TERMINATION";

export type ProgramApprovalDecision = "APPROVED" | "REVISION_REQUESTED";

export type ProgramApprovalSide = "MENTOR" | "MENTEE";

export type ProgramChangeAction = "CREATED" | "UPDATED" | "DELETED";

export type ProgramChangeEntityType =
  | "PROGRAM"
  | "STAGE"
  | "TASK"
  | "TASK_MATERIAL"
  | "DEFICIT"
  | "EVENT"
  | "TASK_EVENT"
  | "PROGRAM_EVENT";

export type ProfessionalDeficitStatus =
  "PENDING_REVIEW" | "REVISION_REQUIRED" | "APPROVED" | "REJECTED";

export type ProfessionalDeficitReviewDecision =
  "APPROVED" | "REVISION_REQUESTED" | "REJECTED";

export type ProgramTaskStatus =
  "PLANNED" | "IN_PROGRESS" | "SUBMITTED" | "REVISION_REQUIRED" | "COMPLETED";

export type ProgramTaskReviewDecision = "APPROVED" | "REVISION_REQUESTED";

export type ProgramTaskMaterialType = "REFERENCE" | "WORK_RESULT";

export type EventLevel = "FEDERAL" | "REGIONAL" | "MUNICIPAL";

export type EventFormat = "ONLINE" | "OFFLINE" | "HYBRID";

// ППН

export type MentorshipProgram = {
  id: number;
  mentorshipId: number;
  title: string;
  goal: string;
  startDate: string;
  endDate: string;
  status: ProgramStatus;
  curatorName: string | null;
  createdAt: string;
  updatedAt: string;
  stages: ProgramStage[];
  completionType: ProgramCompletionType | null;
  completionReason: string | null;
  finalConclusion: string | null;
  completedAt: string | null;
};

export type ProgramStage = {
  id: number;
  stageType: ProgramStageType;
  title: string;
  description: string | null;
  directions: string | null;
  mentorActivities: string | null;
  menteeActivities: string | null;
  startDate: string | null;
  endDate: string | null;
  expectedResults: string | null;
  sortOrder: number;
};

export type CreateMentorshipProgramRequest = {
  title: string;
  goal: string;
  startDate: string;
  endDate: string;
};

export type UpdateMentorshipProgramRequest = {
  title: string;
  goal: string;
  startDate: string;
  endDate: string;
  stages: {
    id: number;
    title: string;
    description: string | null;
    directions: string | null;
    mentorActivities: string | null;
    menteeActivities: string | null;
    startDate: string | null;
    endDate: string | null;
    expectedResults: string | null;
  }[];
};

export type CompleteMentorshipProgramRequest = {
  completionType: ProgramCompletionType;
  finalConclusion?: string | null;
  completionReason?: string | null;
};

// Согласование и история

export type ReviewMentorshipProgramRequest = {
  decision: ProgramApprovalDecision;
  comment?: string | null;
};

export type ProgramApproval = {
  id: number;
  programId: number;
  reviewerId: number;
  reviewerName: string;
  reviewerSide: ProgramApprovalSide;
  decision: ProgramApprovalDecision;
  comment: string | null;
  createdAt: string;
};

export type ProgramChangeHistory = {
  id: number;
  entityType: ProgramChangeEntityType;
  entityId: number;
  action: ProgramChangeAction;
  oldValues: Record<string, unknown> | null;
  newValues: Record<string, unknown> | null;
  changedBy: string;
  createdAt: string;
};

// Профессиональные дефициты

export type ProfessionalDeficit = {
  id: number;
  programId: number;
  title: string;
  description: string;
  diagnosticResult: string;
  targetResult: string;
  priority: number | null;
  status: ProfessionalDeficitStatus;
  createdById: number;
  createdByName: string;
  createdAt: string;
  updatedAt: string;
};

export type SaveProfessionalDeficitRequest = {
  title: string;
  description: string;
  diagnosticResult: string;
  targetResult: string;
  priority?: number | null;
};

export type ProfessionalDeficitReview = {
  id: number;
  deficitId: number;
  decision: ProfessionalDeficitReviewDecision;
  comment: string | null;
  reviewerId: number;
  reviewerName: string;
  createdAt: string;
};

export type ReviewProfessionalDeficitRequest = {
  decision: ProfessionalDeficitReviewDecision;
  comment?: string | null;
};

// Задачи

export type ProgramTask = {
  id: number;
  programId: number;
  stageId: number;
  stageType: ProgramStageType;
  title: string;
  direction: string | null;
  description: string | null;
  goal: string;
  mentorActivity: string | null;
  menteeActivity: string | null;
  startDate: string | null;
  dueDate: string;
  expectedResult: string;
  actualResult: string | null;
  executionDescription: string | null;
  reviewComment: string | null;
  status: ProgramTaskStatus;
  createdById: number;
  createdByName: string;
  createdAt: string;
  updatedAt: string;
  deficits: ProgramTaskDeficit[];
  events: ProgramTaskEvent[];
};

export type ProgramTaskDeficit = {
  deficitId: number;
  title: string;
  priority: number | null;
  status: ProfessionalDeficitStatus;
};

export type CreateProgramTaskRequest = {
  title: string;
  direction?: string | null;
  description?: string | null;
  goal: string;
  mentorActivity?: string | null;
  menteeActivity?: string | null;
  startDate?: string | null;
  dueDate: string;
  expectedResult: string;
  deficitIds?: number[];
};

export type UpdateProgramTaskRequest = CreateProgramTaskRequest & {
  stageId: number;
};

export type UpdateProgramTaskResultRequest = {
  actualResult: string;
  executionDescription: string;
};

export type ReviewProgramTaskRequest = {
  decision: ProgramTaskReviewDecision;
  comment?: string | null;
};

// Комментарии

export type ProgramTaskComment = {
  id: number;
  taskId: number;
  authorId: number;
  authorName: string;
  authorRole: string;
  content: string;
  createdAt: string;
};

export type CreateProgramTaskCommentRequest = {
  content: string;
};

// Материалы и ссылки

export type ProgramTaskMaterial = {
  id: number;
  taskId: number;
  title: string;
  url: string;
  materialType: ProgramTaskMaterialType;
  createdById: number;
  createdByName: string;
  sortOrder: number;
  createdAt: string;
  updatedAt: string;
};

export type SaveProgramTaskMaterialRequest = {
  title: string;
  url: string;
};

// Мероприятия

export type ProgramEventSpeaker = {
  id: number;
  fullName: string;
  position: string | null;
  sortOrder: number;
};

export type ProgramEventMaterialLink = {
  id: number;
  name: string;
  url: string;
  sortOrder: number;
};

export type ProgramEventDetails = {
  id: number;
  name: string;
  description: string | null;
  level: EventLevel;
  format: EventFormat;
  startAt: string;
  endAt: string;
  location: string | null;
  organizerPersonName: string | null;
  organizerOrganizationName: string | null;
  url: string | null;
  active: boolean;
  academicYearId: number;
  academicYearName: string;
  speakers: ProgramEventSpeaker[];
  materialLinks: ProgramEventMaterialLink[];
};

export type ProgramEvent = {
  id: number;
  programId: number;
  event: ProgramEventDetails;
  participationResult: string | null;
  notes: string | null;
  createdAt: string;
  updatedAt: string;
};

export type ProgramTaskEvent = {
  id: number;
  taskId: number;
  programEvent: ProgramEvent;
  createdAt: string;
};

export type AddProgramEventRequest = {
  eventId: number;
};

export type UpdateProgramEventRequest = {
  participationResult?: string | null;
  notes?: string | null;
};

// Документы

export type ProgramDocumentGeneration = {
  id: number;
  generatedByName: string;
  generatedAt: string;
};

// Уведомления

export type NotificationType =
  | "PROGRAM_CREATED"
  | "PROGRAM_UPDATED"
  | "PROGRAM_APPROVED"
  | "PROGRAM_APPROVAL_REQUIRED"
  | "PROGRAM_REVISION_REQUIRED"
  | "PROGRAM_COMPLETED"
  | "TASK_ASSIGNED"
  | "TASK_UPDATED"
  | "TASK_SUBMITTED"
  | "TASK_REVISION_REQUIRED"
  | "TASK_COMPLETED"
  | "TASK_MATERIAL_ADDED"
  | "TASK_MATERIAL_UPDATED"
  | "TASK_MATERIAL_DELETED"
  | "TASK_COMMENT_ADDED"
  | "DEFICIT_CREATED"
  | "DEFICIT_UPDATED"
  | "DEFICIT_REVIEW_REQUIRED"
  | "DEFICIT_REVISION_REQUIRED"
  | "DEFICIT_APPROVED"
  | "DEFICIT_REJECTED"
  | "EVENT_CREATED"
  | "EVENT_UPDATED"
  | "PROGRAM_EVENT_ADDED"
  | "PROGRAM_EVENT_UPDATED"
  | "PROGRAM_EVENT_REMOVED"
  | "TASK_EVENT_ADDED"
  | "TASK_EVENT_REMOVED"
  | "MENTORSHIP_CREATED"
  | "MENTORSHIP_UPDATED";

export type Notification = {
  id: number;
  type: NotificationType;
  title: string;
  message: string;
  relatedEntityType: string | null;
  relatedEntityId: number | null;
  read: boolean;
  createdAt: string;
  actorName: string | null;
};

export type NotificationTarget = {
  notificationId: number;
  relatedEntityType: string | null;
  relatedEntityId: number | null;
  targetType:
    | "PROGRAM"
    | "TASK"
    | "DEFICIT"
    | "PROGRAM_EVENT"
    | "TASK_MATERIAL"
    | "TASK_EVENT"
    | "NONE";
  programId: number | null;
  mentorshipId: number | null;
  taskId: number | null;
};

export type NotificationUnreadCount = {
  count: number;
};

export type PageResponse<T> = {
  content: T[];
  pageable: {
    pageNumber: number;
    pageSize: number;
    offset: number;
    paged: boolean;
    unpaged: boolean;
  };
  totalElements: number;
  totalPages: number;
  last: boolean;
  first: boolean;
  size: number;
  number: number;
  numberOfElements: number;
  empty: boolean;
  sort: {
    sorted: boolean;
    unsorted: boolean;
    empty: boolean;
  };
};
