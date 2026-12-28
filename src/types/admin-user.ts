export type AdminUserRole =
  "REGION_ADMIN" | "MSU_ADMIN" | "OO_ADMIN" | "MENTOR" | "MENTEE";

export type AccountStatus = "PENDING" | "ACCEPTED" | "REJECTED";

export type AdminUserListItem = {
  id: number;
  email: string;
  firstName: string;
  lastName: string;
  middleName: string | null;
  birthDate: string | null;
  isBlock: boolean;
  hasPasswordResetRequest: boolean;
  role: AdminUserRole;
  accountStatus: AccountStatus;
  educationalOrganizationName: string | null;
  msuName: string | null;
};

export type AdminUserProfile = {
  id: number;
  email: string;
  firstName: string;
  lastName: string;
  middleName: string | null;
  birthDate: string | null;
  role: AdminUserRole;
  accountStatus: AccountStatus;
  isBlock: boolean;
  regionName: string | null;
  msuName: string | null;
  educationalOrganizationName: string | null;
  createdAt: string;
  updatedAt: string;
  currentAcademicYearName: string | null;
  currentYearMentorParticipation: boolean | null;
  profileValues: AdminUserProfileValue[];
};

export type AdminUserProfileValue = {
  id: number;
  profileFieldId: number;
  profileFieldName: string;
  fieldType:
    | "TEXT"
    | "TEXTAREA"
    | "NUMBER"
    | "DATE"
    | "BOOLEAN"
    | "SELECT"
    | "MULTISELECT";
  valueText: string | null;
  valueNumber: number | null;
  valueBoolean: boolean | null;
  valueDate: string | null;
  selectedOptions: {
    id: number;
    value: string;
    label: string;
  }[];
  createdAt: string;
  updatedAt: string;
};

export type AdminUsersPage = {
  content: AdminUserListItem[];
  totalElements: number;
  totalPages: number;
  number: number;
  size: number;
  first: boolean;
  last: boolean;
  empty: boolean;
};

export type MentorshipStatus =
  "PENDING" | "ACCEPTED" | "REJECTED" | "ENDED" | "EXPIRED";

export type AdminUserMentorship = {
  mentorshipId: number;
  academicYearId: number;
  academicYearName: string;
  status: MentorshipStatus;
  createdAt: string;
  startedAt: string | null;
  endedAt: string | null;
  relatedUserId: number;
  relatedUserFirstName: string;
  relatedUserLastName: string;
  relatedUserMiddleName: string | null;
  relatedUserRole: AdminUserRole;
  relatedUserEducationalOrganizationName: string | null;
};

export type AdminUserAuditLog = {
  id: number;
  action: string;
  createdAt: string;
  actorId: number | null;
  actorFirstName: string | null;
  actorLastName: string | null;
  actorMiddleName: string | null;
  actorRole: AdminUserRole | null;
  oldAccountStatus: AccountStatus | null;
  newAccountStatus: AccountStatus | null;
  oldIsBlocked: boolean | null;
  newIsBlocked: boolean | null;
  comment: string | null;
  source: "USER" | "SYSTEM";
};
