export type AppRoleCode =
  | 'CITIZEN'
  | 'GOVERNMENT_REVIEWER'
  | 'UNIVERSITY_ADMIN'
  | 'STUDENT'
  | 'FACULTY_MENTOR'
  | 'INDUSTRY_PARTNER'
  | 'PLATFORM_ADMIN'

export type SafeUser = {
  id: string
  name: string | null
  email: string
  roles: AppRoleCode[]
  status: string
}

export type Category = {
  id: string
  name: string
  slug: string
  description?: string | null
}

export type StorageStatus = {
  configured: boolean
  maxSizeBytes: number
  allowedMediaTypes: string[]
}

export type ChallengeAttachment = {
  id: string
  fileName: string
  mediaType: string
  sizeBytes: string | number
  createdAt?: string
}

export type ChallengeLocation = {
  address?: string | null
  city?: string | null
  region?: string | null
  country?: string
  postalCode?: string | null
  latitude?: number | null
  longitude?: number | null
}

export type Challenge = {
  id: string
  title: string
  description: string
  status: string
  priority: string
  creatorId?: string
  createdAt: string
  updatedAt?: string
  submittedAt?: string | null
  categoryId?: string
  category: { id?: string; name: string; slug?: string }
  creator: { id?: string; profile?: { displayName?: string } }
  location?: ChallengeLocation | null
  tags: { tag: { id?: string; name: string; slug?: string } }[]
  attachments: ChallengeAttachment[]
  statusHistory: {
    id: string
    fromStatus: string | null
    toStatus: string
    reason?: string | null
    createdAt: string
    changedBy?: { profile?: { displayName?: string } } | null
  }[]
}

export type ChallengeFormPayload = {
  title: string
  description: string
  categoryId: string
  location?: {
    country: string
    city?: string
    region?: string
    address?: string
    postalCode?: string
    latitude?: number
    longitude?: number
  }
  tags: string[]
}

export type GovernmentSummary = {
  totalSubmitted: number
  pendingReviews: number
  approved: number
  rejected: number
  needsInformation: number
}

export type ReviewCommentItem = {
  id: string
  body: string
  isInternal?: boolean
  createdAt: string
  author: { id: string; profile?: { displayName?: string } | null }
}

export type ChallengeReviewRecord = {
  id: string
  decision: 'PENDING' | 'APPROVED' | 'REJECTED' | 'NEEDS_INFORMATION'
  summary?: string | null
  reviewedAt?: string | null
  createdAt: string
  reviewer: { id: string; profile?: { displayName?: string } | null }
}

export type GovernmentChallengeDetail = Challenge & {
  creator: {
    id: string
    email: string
    profile?: { displayName?: string; city?: string | null; region?: string | null; country?: string | null } | null
  }
  assignedReviewer?: { id: string; profile?: { displayName?: string } | null } | null
  reviews: ChallengeReviewRecord[]
  comments: ReviewCommentItem[]
}

export type AIReviewState = 'PENDING' | 'ACCEPTED' | 'REJECTED' | 'DISMISSED'

export type AIClassificationItem = {
  id: string
  suggestedCategory: string
  suggestedPriority?: string | null
  confidence?: string | number | null
  modelName: string
  explanation?: string | null
  reviewState: AIReviewState
  metadata?: {
    keywords?: string[]
    needsHumanReview?: boolean
    priorityConfidence?: number
    priorityReasoning?: string
    impactSummary?: string
    riskIndicators?: string[]
    insufficientInformation?: boolean
  } | null
}

export type AIDuplicateMatchItem = {
  id: string
  candidateChallengeId: string
  similarityScore: string | number
  reviewState: AIReviewState
  explanation?: string | null
  candidateChallenge: { id: string; title: string; status: string }
}

export type AIUniversityMatchItem = {
  id: string
  universityId: string
  score: string | number
  rationale?: string | null
  reviewState: AIReviewState
  university: { id: string; name: string; acronym?: string | null; country: string; region?: string | null }
}

export type ChallengeAiInsights = {
  classifications: AIClassificationItem[]
  duplicateMatches: AIDuplicateMatchItem[]
  universityMatches: AIUniversityMatchItem[]
}

export type UniversityDepartment = {
  id: string
  name: string
  description?: string | null
}

export type UniversityExpertise = {
  id: string
  name: string
  description?: string | null
}

export type UniversityMembershipItem = {
  id: string
  role: 'STUDENT' | 'FACULTY' | 'ADMINISTRATOR' | 'STAFF' | 'RESEARCHER'
  title?: string | null
  isPrimary: boolean
  leftAt?: string | null
  department?: { id: string; name: string } | null
  user: { id: string; email?: string; profile?: { displayName?: string } | null }
}

export type UniversityListItem = {
  id: string
  name: string
  slug: string
  acronym?: string | null
  description?: string | null
  websiteUrl?: string | null
  country: string
  region?: string | null
  isActive: boolean
  departments: { id: string; name: string }[]
  expertise: { id: string; name: string }[]
  _count: { memberships: number; teams: number }
}

export type UniversityDetail = {
  id: string
  name: string
  slug: string
  acronym?: string | null
  description?: string | null
  websiteUrl?: string | null
  country: string
  region?: string | null
  isActive: boolean
  canManage: boolean
  departments: UniversityDepartment[]
  expertise: UniversityExpertise[]
  memberships: UniversityMembershipItem[]
  aiMatches: {
    id: string
    score: string | number
    rationale?: string | null
    reviewState: AIReviewState
    challenge: { id: string; title: string; status: string; priority: string }
  }[]
}

export type StudentProfileData = {
  userId: string
  email?: string
  displayName: string | null
  portfolioUrl?: string | null
  enrollmentNumber?: string | null
  academicYear?: string | null
  degreeProgram?: string | null
  skills: string[]
  interests: string[]
  experience?: string | null
  universityMemberships: {
    id: string
    role: string
    university: { id: string; name: string; acronym?: string | null }
    department?: { id: string; name: string } | null
  }[]
  teamMemberships?: {
    role: string
    team: { id: string; name: string; status: string; challenge?: { id: string; title: string; status: string } | null }
  }[]
}

export type MentorProfileData = {
  userId: string
  email?: string
  displayName: string | null
  websiteUrl?: string | null
  designation?: string | null
  expertiseAreas: string[]
  researchInterests: string[]
  experience?: string | null
  qualifications?: string | null
  availability: 'AVAILABLE' | 'LIMITED' | 'UNAVAILABLE' | string
  mentoredTeamCount?: number
  universityMemberships: {
    id: string
    role: string
    university: { id: string; name: string; acronym?: string | null }
    department?: { id: string; name: string } | null
  }[]
  mentoredTeams?: {
    assignedAt: string
    team: { id: string; name: string; status: string; university: { id: string; name: string }; challenge?: { id: string; title: string } | null }
  }[]
}

export type ProjectTeamItem = {
  id: string
  name: string
  status: string
  description?: string | null
  university: { id: string; name: string; acronym?: string | null }
  challenge?: { id: string; title: string; status: string } | null
  _count?: { members: number; mentors: number }
}

export type ProjectTeamDetail = ProjectTeamItem & {
  members: {
    userId: string
    role: 'LEAD' | 'MEMBER'
    joinedAt: string
    user: { id: string; profile?: { displayName?: string } | null }
  }[]
  mentors: {
    mentorId: string
    assignedAt: string
    mentor: { id: string; profile?: { displayName?: string } | null }
  }[]
}

export type IndustrySupportType = 'MENTORING' | 'FUNDING' | 'EQUIPMENT' | 'DATA' | 'TECHNICAL_ASSISTANCE' | 'OTHER'

export type IndustryPartnerItem = {
  id: string
  userId: string
  organizationName: string
  industry?: string | null
  websiteUrl?: string | null
  verifiedAt?: string | null
  organizationType?: string | null
  description?: string | null
  location?: string | null
  expertise: string[]
  contactInfo?: string | null
  _count?: { requests: number; supports: number }
}

export type CollaborationRequestItem = {
  id: string
  supportType: IndustrySupportType
  details: string
  status: 'REQUESTED' | 'UNDER_REVIEW' | 'ACCEPTED' | 'DECLINED' | 'WITHDRAWN' | 'COMPLETED'
  createdAt: string
  reviewedAt?: string | null
  partner: { id: string; organizationName: string; industry?: string | null }
  challenge: { id: string; title: string; status: string }
}

export type PartnerSupportItem = {
  id: string
  supportType: IndustrySupportType
  description?: string | null
  amount?: string | null
  currency?: string | null
  partner: { id: string; organizationName: string }
  project: { id: string; title: string; status: string }
}

export type ProjectProposalItem = {
  id: string
  title: string
  summary: string
  status: string
  requestedBudget?: string | null
  currency?: string | null
  challenge: { id: string; title: string; status?: string }
  team: { id: string; name: string; university: { id: string; name: string } }
  project?: { id: string; status: string } | null
}

export type ProjectSummaryStats = {
  totalProjects: number
  activeProjects: number
  completedProjects: number
  pendingApprovals: number
}

export type ProjectProgressSummary = {
  projectStatus: string
  totalMilestones: number
  completedMilestones: number
  overdueMilestones: number
  milestoneCompletionPercent: number
  totalDeliverables: number
  acceptedDeliverables: number
  pendingApprovals: number
  approvedApprovals: number
  testsPassed: number
  testsFailed: number
  testsTotal: number
}

export type ProjectListItem = {
  id: string
  title: string
  description?: string | null
  status: 'PLANNED' | 'ACTIVE' | 'ON_HOLD' | 'COMPLETED' | 'CANCELLED'
  createdAt: string
  proposal: {
    challenge: { id: string; title: string; status: string }
    team: { id: string; name: string; university: { id: string; name: string; acronym?: string | null } }
  }
  _count?: { milestones: number; deliverables: number; approvals: number; testResults: number }
}

export type ProjectDetail = {
  id: string
  title: string
  description?: string | null
  status: 'PLANNED' | 'ACTIVE' | 'ON_HOLD' | 'COMPLETED' | 'CANCELLED'
  startsAt?: string | null
  targetDate?: string | null
  proposal: {
    id: string
    title: string
    requestedBudget?: string | null
    currency?: string | null
    challenge: { id: string; title: string; status: string; priority: string }
    team: {
      id: string
      name: string
      university: { id: string; name: string; acronym?: string | null }
      members: { userId: string; role: string; user: { id: string; profile?: { displayName?: string } | null } }[]
      mentors: { mentorId: string; mentor: { id: string; profile?: { displayName?: string } | null } }[]
    }
  }
  milestones: { id: string; title: string; description?: string | null; sequence: number; status: string; dueAt?: string | null }[]
  deliverables: {
    id: string
    title: string
    status: string
    mediaType: string
    sizeBytes: string
    milestone?: { id: string; title: string } | null
    submittedBy: { id: string; profile?: { displayName?: string } | null }
  }[]
  approvals: {
    id: string
    decision: string
    comments?: string | null
    createdAt: string
    approver: { id: string; profile?: { displayName?: string } | null }
  }[]
  testResults: {
    id: string
    outcome: string
    summary: string
    testedAt: string
    metadata?: { title?: string } | null
    tester: { id: string; profile?: { displayName?: string } | null }
  }[]
  implementation?: {
    id: string
    status: string
    implementingAgency?: string | null
    notes?: string | null
  } | null
  progress: ProjectProgressSummary
}

export type NotificationType =
  | 'CHALLENGE_UPDATE'
  | 'REVIEW_UPDATE'
  | 'TEAM_INVITATION'
  | 'PROPOSAL_UPDATE'
  | 'PROJECT_UPDATE'
  | 'COLLABORATION_UPDATE'
  | 'SYSTEM'

export type NotificationItem = {
  id: string
  type: NotificationType
  title: string
  body?: string | null
  data?: Record<string, unknown> | null
  readAt?: string | null
  createdAt: string
}

