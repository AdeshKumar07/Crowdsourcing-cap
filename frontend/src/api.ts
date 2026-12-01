import type {
  AIReviewState,
  Category,
  Challenge,
  ChallengeAiInsights,
  ChallengeAttachment,
  ChallengeFormPayload,
  CollaborationRequestItem,
  GovernmentChallengeDetail,
  GovernmentSummary,
  IndustryPartnerItem,
  MentorProfileData,
  NotificationItem,
  PartnerSupportItem,
  ProjectDetail,
  ProjectListItem,
  ProjectProposalItem,
  ProjectSummaryStats,
  ProjectTeamDetail,
  ProjectTeamItem,
  ReviewCommentItem,
  SafeUser,
  StorageStatus,
  StudentProfileData,
  UniversityDetail,
  UniversityListItem,
} from './types'

type ApiError = { error?: { message?: string } }

export async function api<T>(path: string, token: string, options: RequestInit = {}): Promise<T> {
  let response: Response
  try {
    response = await fetch(path, {
      ...options,
      headers: {
        Accept: 'application/json',
        ...(options.body ? { 'Content-Type': 'application/json' } : {}),
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
        ...options.headers,
      },
    })
  } catch {
    throw new Error('Network error: unable to reach the server.')
  }
  if (!response.ok) {
    if (response.status === 401 && token) {
      window.dispatchEvent(new CustomEvent('sih:auth-expired'))
    }
    const body = (await response.json().catch(() => ({}))) as ApiError
    throw new Error(body.error?.message ?? `Request failed (${response.status})`)
  }
  if (response.status === 204) return undefined as T
  return response.json() as Promise<T>
}

export function fetchMe(token: string) {
  return api<{ user: SafeUser }>('/api/auth/me', token)
}

export function fetchCategories(token: string) {
  return api<{ data: Category[] }>('/api/challenges/categories', token)
}

export function fetchStorageStatus(token: string) {
  return api<{ data: StorageStatus }>('/api/challenges/storage-status', token)
}

export function fetchChallenges(token: string, params: Record<string, string>) {
  const qs = new URLSearchParams(params).toString()
  return api<{ data: Challenge[]; pagination: { page: number; pageSize: number; total: number; pages: number } }>(
    `/api/challenges?${qs}`,
    token,
  )
}

export function fetchChallenge(token: string, id: string) {
  return api<{ data: Challenge }>(`/api/challenges/${id}`, token)
}

export function createChallenge(token: string, payload: ChallengeFormPayload) {
  return api<{ data: Challenge }>('/api/challenges', token, {
    method: 'POST',
    body: JSON.stringify(payload),
  })
}

export function updateChallenge(token: string, id: string, payload: Partial<ChallengeFormPayload>) {
  return api<{ data: Challenge }>(`/api/challenges/${id}`, token, {
    method: 'PATCH',
    body: JSON.stringify(payload),
  })
}

export function archiveChallenge(token: string, id: string) {
  return api<void>(`/api/challenges/${id}`, token, { method: 'DELETE' })
}

export async function uploadChallengeAttachment(token: string, challengeId: string, file: File): Promise<ChallengeAttachment> {
  const uploadMeta = await api<{ data: { uploadUrl: string; storagePath: string } }>(
    `/api/challenges/${challengeId}/attachments/upload-url`,
    token,
    {
      method: 'POST',
      body: JSON.stringify({ fileName: file.name, mediaType: file.type, sizeBytes: file.size }),
    },
  )

  const putResponse = await fetch(uploadMeta.data.uploadUrl, {
    method: 'PUT',
    headers: { 'Content-Type': file.type },
    body: file,
  })
  if (!putResponse.ok) {
    throw new Error(`File upload failed (${putResponse.status}).`)
  }

  const registered = await api<{ data: ChallengeAttachment }>(`/api/challenges/${challengeId}/attachments`, token, {
    method: 'POST',
    body: JSON.stringify({
      fileName: file.name,
      storagePath: uploadMeta.data.storagePath,
      mediaType: file.type,
      sizeBytes: file.size,
    }),
  })
  return registered.data
}

export function getAttachmentDownloadUrl(token: string, challengeId: string, attachmentId: string) {
  return api<{ data: { downloadUrl: string; expiresInSeconds: number; fileName: string } }>(
    `/api/challenges/${challengeId}/attachments/${attachmentId}/download-url`,
    token,
  )
}

export function resubmitChallenge(token: string, id: string) {
  return api<{ data: Challenge }>(`/api/challenges/${id}/resubmit`, token, { method: 'POST' })
}

export function fetchGovernmentChallenges(token: string, params: Record<string, string>) {
  const qs = new URLSearchParams(params).toString()
  return api<{
    data: Challenge[]
    pagination: { page: number; pageSize: number; total: number; pages: number }
    summary: GovernmentSummary
  }>(`/api/government/challenges?${qs}`, token)
}

export function fetchGovernmentChallengeDetail(token: string, id: string) {
  return api<{ data: GovernmentChallengeDetail }>(`/api/government/challenges/${id}`, token)
}

export function startGovernmentReview(token: string, id: string) {
  return api<{ data: GovernmentChallengeDetail }>(`/api/government/challenges/${id}/start-review`, token, {
    method: 'POST',
  })
}

export function approveGovernmentChallenge(token: string, id: string, payload: { summary?: string; priority?: string }) {
  return api<{ data: GovernmentChallengeDetail }>(`/api/government/challenges/${id}/approve`, token, {
    method: 'POST',
    body: JSON.stringify(payload),
  })
}

export function rejectGovernmentChallenge(token: string, id: string, reason: string) {
  return api<{ data: GovernmentChallengeDetail }>(`/api/government/challenges/${id}/reject`, token, {
    method: 'POST',
    body: JSON.stringify({ reason }),
  })
}

export function requestGovernmentChanges(token: string, id: string, message: string) {
  return api<{ data: GovernmentChallengeDetail }>(`/api/government/challenges/${id}/request-changes`, token, {
    method: 'POST',
    body: JSON.stringify({ message }),
  })
}

export function postGovernmentComment(token: string, id: string, body: string, isInternal: boolean) {
  return api<{ data: ReviewCommentItem }>(`/api/government/challenges/${id}/comments`, token, {
    method: 'POST',
    body: JSON.stringify({ body, isInternal }),
  })
}

export function fetchChallengeAiInsights(token: string, challengeId: string) {
  return api<{ data: ChallengeAiInsights }>(`/api/ai/challenges/${challengeId}`, token)
}

export function triggerAiAnalysis(token: string, challengeId: string) {
  return api<{ data: unknown }>(`/api/ai/challenges/${challengeId}/analyze`, token, { method: 'POST' })
}

export function triggerDuplicateDetection(token: string, challengeId: string) {
  return api<{ data: unknown }>(`/api/ai/challenges/${challengeId}/detect-duplicates`, token, { method: 'POST' })
}

export function triggerUniversityRecommendation(token: string, challengeId: string) {
  return api<{ data: unknown }>(`/api/ai/challenges/${challengeId}/recommend-universities`, token, { method: 'POST' })
}

export function decideAiSuggestion(
  token: string,
  kind: 'classifications' | 'duplicates' | 'university-matches',
  id: string,
  decision: Exclude<AIReviewState, 'PENDING'>,
) {
  return api<{ data: unknown }>(`/api/ai/${kind}/${id}/decision`, token, {
    method: 'POST',
    body: JSON.stringify({ decision }),
  })
}

export function fetchUniversities(token: string, params: Record<string, string>) {
  const qs = new URLSearchParams(params).toString()
  return api<{ data: UniversityListItem[]; pagination: { page: number; pageSize: number; total: number; pages: number } }>(
    `/api/universities?${qs}`,
    token,
  )
}

export function fetchUniversityDetail(token: string, id: string) {
  return api<{ data: UniversityDetail }>(`/api/universities/${id}`, token)
}

export function createUniversity(
  token: string,
  payload: {
    name: string
    acronym?: string
    description?: string
    websiteUrl?: string
    country: string
    region?: string
    adminEmail?: string
  },
) {
  return api<{ data: UniversityListItem }>('/api/universities', token, {
    method: 'POST',
    body: JSON.stringify(payload),
  })
}

export function updateUniversity(
  token: string,
  id: string,
  payload: { name?: string; acronym?: string | null; description?: string | null; websiteUrl?: string | null; country?: string; region?: string | null },
) {
  return api<{ data: UniversityListItem }>(`/api/universities/${id}`, token, {
    method: 'PATCH',
    body: JSON.stringify(payload),
  })
}

export function addUniversityDepartment(token: string, universityId: string, name: string, description?: string) {
  return api<{ data: unknown }>(`/api/universities/${universityId}/departments`, token, {
    method: 'POST',
    body: JSON.stringify({ name, ...(description ? { description } : {}) }),
  })
}

export function deleteUniversityDepartment(token: string, universityId: string, departmentId: string) {
  return api<void>(`/api/universities/${universityId}/departments/${departmentId}`, token, { method: 'DELETE' })
}

export function addUniversityExpertise(token: string, universityId: string, name: string, description?: string) {
  return api<{ data: unknown }>(`/api/universities/${universityId}/expertise`, token, {
    method: 'POST',
    body: JSON.stringify({ name, ...(description ? { description } : {}) }),
  })
}

export function deleteUniversityExpertise(token: string, universityId: string, expertiseId: string) {
  return api<void>(`/api/universities/${universityId}/expertise/${expertiseId}`, token, { method: 'DELETE' })
}

export function addUniversityMembership(
  token: string,
  universityId: string,
  payload: { email: string; role: string; departmentId?: string; title?: string },
) {
  return api<{ data: unknown }>(`/api/universities/${universityId}/memberships`, token, {
    method: 'POST',
    body: JSON.stringify(payload),
  })
}

export function deleteUniversityMembership(token: string, universityId: string, membershipId: string) {
  return api<void>(`/api/universities/${universityId}/memberships/${membershipId}`, token, { method: 'DELETE' })
}

export function fetchMyStudentProfile(token: string) {
  return api<{ data: StudentProfileData }>('/api/students/profile', token)
}

export function saveMyStudentProfile(token: string, payload: Record<string, unknown>) {
  return api<{ data: StudentProfileData }>('/api/students/profile', token, {
    method: 'POST',
    body: JSON.stringify(payload),
  })
}

export function requestStudentMembership(token: string, universityId: string, departmentId?: string) {
  return api<{ data: unknown }>('/api/students/membership-request', token, {
    method: 'POST',
    body: JSON.stringify({ universityId, ...(departmentId ? { departmentId } : {}) }),
  })
}

export function fetchStudents(token: string, params: Record<string, string>) {
  return api<{ data: StudentProfileData[]; pagination: { page: number; pageSize: number; total: number; pages: number } }>(
    `/api/students?${new URLSearchParams(params).toString()}`,
    token,
  )
}

export function fetchMyMentorProfile(token: string) {
  return api<{ data: MentorProfileData }>('/api/mentors/profile', token)
}

export function saveMyMentorProfile(token: string, payload: Record<string, unknown>) {
  return api<{ data: MentorProfileData }>('/api/mentors/profile', token, {
    method: 'POST',
    body: JSON.stringify(payload),
  })
}

export function fetchMentors(token: string, params: Record<string, string>) {
  return api<{ data: MentorProfileData[]; pagination: { page: number; pageSize: number; total: number; pages: number } }>(
    `/api/mentors?${new URLSearchParams(params).toString()}`,
    token,
  )
}

export function fetchTeams(token: string, params: Record<string, string>) {
  return api<{ data: ProjectTeamItem[]; pagination: { page: number; pageSize: number; total: number; pages: number } }>(
    `/api/teams?${new URLSearchParams(params).toString()}`,
    token,
  )
}

export function createTeam(token: string, payload: { name: string; universityId: string; challengeId?: string; description?: string }) {
  return api<{ data: ProjectTeamItem }>('/api/teams', token, {
    method: 'POST',
    body: JSON.stringify(payload),
  })
}

export function fetchTeamDetail(token: string, id: string) {
  return api<{ data: ProjectTeamDetail }>(`/api/teams/${id}`, token)
}

export function requestJoinTeam(token: string, teamId: string) {
  return api<{ data: unknown }>(`/api/teams/${teamId}/join-request`, token, { method: 'POST' })
}

export function approveTeamMember(token: string, teamId: string, memberId: string) {
  return api<{ data: unknown }>(`/api/teams/${teamId}/members/${memberId}/approve`, token, { method: 'POST' })
}

export function removeTeamMember(token: string, teamId: string, memberId: string) {
  return api<void>(`/api/teams/${teamId}/members/${memberId}`, token, { method: 'DELETE' })
}

export function requestTeamMentor(token: string, teamId: string, mentorId: string, message?: string) {
  return api<{ data: unknown }>(`/api/teams/${teamId}/mentor-requests`, token, {
    method: 'POST',
    body: JSON.stringify({ mentorId, ...(message ? { message } : {}) }),
  })
}

export function approveTeamMentor(token: string, teamId: string, mentorId: string) {
  return api<{ data: unknown }>(`/api/teams/${teamId}/mentors/${mentorId}/approve`, token, { method: 'POST' })
}

export function removeTeamMentor(token: string, teamId: string, mentorId: string) {
  return api<void>(`/api/teams/${teamId}/mentors/${mentorId}`, token, { method: 'DELETE' })
}

export function fetchIndustryOpportunities(token: string) {
  return api<{
    data: {
      challenges: { id: string; title: string; description: string; status: string; priority: string; category: { name: string } }[]
      projects: { id: string; title: string; description?: string | null; status: string }[]
    }
  }>('/api/industry/opportunities', token)
}

export function fetchIndustryPartners(token: string, params: Record<string, string>) {
  return api<{ data: IndustryPartnerItem[]; pagination: { page: number; pageSize: number; total: number; pages: number } }>(
    `/api/industry/partners?${new URLSearchParams(params).toString()}`,
    token,
  )
}

export function createIndustryPartner(token: string, payload: Record<string, unknown>) {
  return api<{ data: IndustryPartnerItem }>('/api/industry/partners', token, {
    method: 'POST',
    body: JSON.stringify(payload),
  })
}

export function fetchCollaborations(token: string, params: Record<string, string>) {
  return api<{ data: CollaborationRequestItem[]; pagination: { page: number; pageSize: number; total: number; pages: number } }>(
    `/api/industry/collaborations?${new URLSearchParams(params).toString()}`,
    token,
  )
}

export function createCollaboration(token: string, payload: { challengeId: string; supportType: string; details: string }) {
  return api<{ data: CollaborationRequestItem }>('/api/industry/collaborations', token, {
    method: 'POST',
    body: JSON.stringify(payload),
  })
}

export function decideCollaborationRequest(
  token: string,
  id: string,
  action: 'approve' | 'reject' | 'request-changes',
  body: Record<string, string>,
) {
  return api<{ data: CollaborationRequestItem }>(`/api/industry/collaborations/${id}/${action}`, token, {
    method: 'POST',
    body: JSON.stringify(body),
  })
}

export function fetchPartnerSupports(token: string) {
  return api<{ data: PartnerSupportItem[] }>('/api/industry/supports', token)
}

export function createPartnerSupport(token: string, payload: Record<string, unknown>) {
  return api<{ data: PartnerSupportItem }>('/api/industry/supports', token, {
    method: 'POST',
    body: JSON.stringify(payload),
  })
}

export function fetchProjectProposals(token: string) {
  return api<{ data: ProjectProposalItem[] }>('/api/projects/proposals', token)
}

export function createProjectProposal(token: string, payload: Record<string, unknown>) {
  return api<{ data: ProjectProposalItem }>('/api/projects/proposals', token, {
    method: 'POST',
    body: JSON.stringify(payload),
  })
}

export function approveProjectProposal(token: string, proposalId: string) {
  return api<{ data: unknown }>(`/api/projects/proposals/${proposalId}/approve`, token, { method: 'POST' })
}

export function fetchProjects(token: string, params: Record<string, string>) {
  return api<{
    data: ProjectListItem[]
    pagination: { page: number; pageSize: number; total: number; pages: number }
    summary: ProjectSummaryStats
  }>(`/api/projects?${new URLSearchParams(params).toString()}`, token)
}

export function createProject(token: string, payload: { proposalId: string; title?: string; description?: string }) {
  return api<{ data: ProjectListItem }>('/api/projects', token, {
    method: 'POST',
    body: JSON.stringify(payload),
  })
}

export function fetchProjectDetail(token: string, id: string) {
  return api<{ data: ProjectDetail }>(`/api/projects/${id}`, token)
}

export function createProjectMilestone(token: string, projectId: string, payload: { title: string; description?: string; dueAt?: string }) {
  return api<{ data: unknown }>(`/api/projects/${projectId}/milestones`, token, {
    method: 'POST',
    body: JSON.stringify(payload),
  })
}

export function updateProjectMilestone(token: string, projectId: string, milestoneId: string, status: string) {
  return api<{ data: unknown }>(`/api/projects/${projectId}/milestones/${milestoneId}`, token, {
    method: 'PATCH',
    body: JSON.stringify({ status }),
  })
}

export function createProjectDeliverable(token: string, projectId: string, payload: Record<string, unknown>) {
  return api<{ data: unknown }>(`/api/projects/${projectId}/deliverables`, token, {
    method: 'POST',
    body: JSON.stringify(payload),
  })
}

export function updateProjectDeliverableStatus(token: string, projectId: string, deliverableId: string, status: string) {
  return api<{ data: unknown }>(`/api/projects/${projectId}/deliverables/${deliverableId}`, token, {
    method: 'PATCH',
    body: JSON.stringify({ status }),
  })
}

export function submitProjectApproval(token: string, projectId: string, decision: string, comments?: string) {
  return api<{ data: unknown }>(`/api/projects/${projectId}/approvals`, token, {
    method: 'POST',
    body: JSON.stringify({ decision, ...(comments ? { comments } : {}) }),
  })
}

export function submitProjectTestResult(token: string, projectId: string, payload: Record<string, unknown>) {
  return api<{ data: unknown }>(`/api/projects/${projectId}/test-results`, token, {
    method: 'POST',
    body: JSON.stringify(payload),
  })
}

export function upsertProjectImplementation(token: string, projectId: string, payload: Record<string, unknown>) {
  return api<{ data: unknown }>(`/api/projects/${projectId}/implementation`, token, {
    method: 'POST',
    body: JSON.stringify(payload),
  })
}

export function fetchNotifications(token: string, params: Record<string, string>) {
  return api<{
    data: NotificationItem[]
    unreadCount: number
    pagination: { page: number; pageSize: number; total: number; pages: number }
  }>(`/api/notifications?${new URLSearchParams(params).toString()}`, token)
}

export function fetchUnreadNotificationCount(token: string) {
  return api<{ data: { unreadCount: number } }>('/api/notifications/unread-count', token)
}

export function markNotificationRead(token: string, id: string) {
  return api<{ data: NotificationItem }>(`/api/notifications/${id}/read`, token, { method: 'PATCH' })
}

export function markAllNotificationsRead(token: string) {
  return api<{ data: { updatedCount: number } }>('/api/notifications/read-all', token, { method: 'PATCH' })
}

export function deleteNotification(token: string, id: string) {
  return api<void>(`/api/notifications/${id}`, token, { method: 'DELETE' })
}

export function fetchAnalyticsOverview(token: string, range: string) {
  return api<{ data: { range: string; scope: string; kpis: Record<string, number> } }>(
    `/api/analytics/overview?range=${range}`,
    token,
  )
}

export function fetchChallengeAnalytics(token: string, range: string) {
  return api<{
    data: {
      byStatus: { label: string; count: number }[]
      byPriority: { label: string; count: number }[]
      byCategory: { label: string; count: number }[]
      byCountry: { label: string; count: number }[]
      overTime: { date: string; count: number }[]
    }
  }>(`/api/analytics/challenges?range=${range}`, token)
}

export function fetchGovernmentAnalytics(token: string, range: string) {
  return api<{
    data: {
      pendingWorkload: number
      averageReviewHours: number | null
      byDecision: { label: string; count: number }[]
      reviewerActivity: { reviewerName: string; count: number }[]
    }
  }>(`/api/analytics/government?range=${range}`, token)
}

export function fetchUniversityAnalytics(token: string) {
  return api<{
    data: {
      totalUniversities: number
      activeUniversities: number
      participation: { id: string; name: string; memberships: number; teams: number; departments: number }[]
      topExpertise: { label: string; count: number }[]
    }
  }>('/api/analytics/universities', token)
}

export function fetchProjectAnalytics(token: string, range: string) {
  return api<{
    data: {
      byStatus: { label: string; count: number }[]
      milestones: { total: number; completed: number; overdue: number; completionPercent: number; byStatus: { label: string; count: number }[] }
      deliverablesByStatus: { label: string; count: number }[]
      implementationsByStatus: { label: string; count: number }[]
    }
  }>(`/api/analytics/projects?range=${range}`, token)
}

export function fetchIndustryAnalytics(token: string, range: string) {
  return api<{
    data: {
      totalPartners: number
      verifiedPartners: number
      partnersByIndustry: { label: string; count: number }[]
      collaborationsByStatus: { label: string; count: number }[]
      collaborationsByType: { label: string; count: number }[]
      supportsByType: { label: string; count: number }[]
      fundingByCurrency: { currency: string; totalAmount: string }[]
    }
  }>(`/api/analytics/industry?range=${range}`, token)
}

export function fetchImpactAnalytics(token: string, range: string) {
  return api<{
    data: {
      implementedSolutions: number
      completedProjects: number
      approvedChallenges: number
      acceptedCollaborations: number
      limitationNote: string
    }
  }>(`/api/analytics/impact?range=${range}`, token)
}

export interface MonitoringOverview {
  checkedAt: string
  overallStatus: 'ok' | 'degraded' | 'unavailable'
  services: {
    backend: string
    database: string
    aiService: string
    storage: string
  }
  metrics: {
    startedAt: string
    uptimeSeconds: number
    http: {
      totalRequests: number
      statusClasses: { '2xx': number; '3xx': number; '4xx': number; '5xx': number }
      avgResponseMs: number
      errorRate: number
      slowRequests: number
      requestsLastMinute: number
    }
    database: {
      status: string
      queryCount: number
      failedCount: number
      lastQueryDurationMs: number | null
      pool: { totalCount: number; idleCount: number; waitingCount: number } | null
    }
    ai: {
      status: string
      requestCount: number
      successCount: number
      failureCount: number
      timeoutCount: number
      avgDurationMs: number
    }
    storage: { configured: boolean; bucket: string | null }
    recentEvents: { timestamp: string; level: string; category: string; message: string; requestId?: string }[]
    recentErrors: { timestamp: string; requestId?: string; method: string; path: string; status: number; category: string; message: string }[]
    recentAlerts: { timestamp: string; key: string; severity: string; message: string; occurrences: number }[]
  }
}

export function fetchMonitoringOverview(token: string) {
  return api<{ data: MonitoringOverview }>('/api/monitoring/overview', token)
}

export interface AdminUserItem {
  id: string
  name: string | null
  email: string
  status: string
  emailVerifiedAt: string | null
  lastLoginAt: string | null
  createdAt: string
  roles: import('./types').AppRoleCode[]
}

export interface AdminUsersResponse {
  users: AdminUserItem[]
  total: number
  pendingApprovals: number
  byRole: { role: string; count: number }[]
}

export function fetchAdminUsers(token: string) {
  return api<{ data: AdminUsersResponse }>('/api/admin/users', token)
}

export function updateAdminUserStatus(token: string, userId: string, status: 'ACTIVE' | 'SUSPENDED' | 'DEACTIVATED') {
  return api<{ data: AdminUserItem }>(`/api/admin/users/${userId}/status`, token, {
    method: 'PATCH',
    body: JSON.stringify({ status }),
  })
}

export function updateAdminUserRoles(token: string, userId: string, roles: import('./types').AppRoleCode[]) {
  return api<{ data: AdminUserItem }>(`/api/admin/users/${userId}/roles`, token, {
    method: 'PATCH',
    body: JSON.stringify({ roles }),
  })
}

export interface AdminCategoryItem {
  id: string
  name: string
  slug: string
  description: string | null
  isActive: boolean
  createdAt: string
}

export function fetchAdminCategories(token: string) {
  return api<{ data: AdminCategoryItem[] }>('/api/admin/categories', token)
}

export function createAdminCategory(token: string, payload: { name: string; description?: string }) {
  return api<{ data: AdminCategoryItem }>('/api/admin/categories', token, {
    method: 'POST',
    body: JSON.stringify(payload),
  })
}

export function updateAdminCategory(
  token: string,
  categoryId: string,
  payload: { name?: string; description?: string | null; isActive?: boolean },
) {
  return api<{ data: AdminCategoryItem }>(`/api/admin/categories/${categoryId}`, token, {
    method: 'PATCH',
    body: JSON.stringify(payload),
  })
}


export function sendAssistantMessage(payload: {
  message: string
  currentPath?: string
  userRole?: string
  history?: { role: 'user' | 'assistant'; content: string }[]
}) {
  return api<{ data: { reply: string; modelName: string } }>('/api/ai/chat', '', {
    method: 'POST',
    body: JSON.stringify(payload),
  })
}
