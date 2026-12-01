import type { AppRoleCode } from '../../types'

export type DashboardSectionId =
  | 'overview'
  | 'submit'
  | 'my-challenges'
  | 'explore'
  | 'review-queue'
  | 'validated'
  | 'priority'
  | 'review-history'
  | 'university-profile'
  | 'members'
  | 'teams'
  | 'projects'
  | 'proposals'
  | 'milestones'
  | 'mentors'
  | 'students'
  | 'industry'
  | 'analytics'
  | 'admin-users'
  | 'admin-categories'
  | 'monitoring'
  | 'notifications'
  | 'profile'

export interface RoleNavItem {
  id: DashboardSectionId
  label: string
}

export const ROLE_META: Record<
  AppRoleCode,
  { slug: string; label: string; title: string; subtitle: string; nav: RoleNavItem[] }
> = {
  CITIZEN: {
    slug: 'citizen',
    label: 'Citizen',
    title: 'Citizen Workspace',
    subtitle: 'Submit local societal challenges and track public validation progress.',
    nav: [
      { id: 'overview', label: 'Overview' },
      { id: 'submit', label: 'Submit Challenge' },
      { id: 'my-challenges', label: 'My Challenges' },
      { id: 'explore', label: 'Explore Challenges' },
      { id: 'notifications', label: 'Notifications' },
      { id: 'profile', label: 'Profile' },
    ],
  },
  GOVERNMENT_REVIEWER: {
    slug: 'government',
    label: 'Government Authority',
    title: 'Government Review Workspace',
    subtitle: 'Validate, triage, and prioritize societal challenges with AI insights.',
    nav: [
      { id: 'overview', label: 'Overview' },
      { id: 'review-queue', label: 'Review Queue' },
      { id: 'validated', label: 'Validated Challenges' },
      { id: 'priority', label: 'Priority Analysis' },
      { id: 'review-history', label: 'Review History' },
      { id: 'notifications', label: 'Notifications' },
      { id: 'profile', label: 'Profile' },
    ],
  },
  UNIVERSITY_ADMIN: {
    slug: 'university',
    label: 'University Representative',
    title: 'University Workspace',
    subtitle: 'Manage institutional profile, member approvals, teams, and collaborations.',
    nav: [
      { id: 'overview', label: 'Overview' },
      { id: 'university-profile', label: 'Institution Profile' },
      { id: 'members', label: 'Members' },
      { id: 'teams', label: 'Student Teams' },
      { id: 'explore', label: 'Validated Challenges' },
      { id: 'projects', label: 'Ongoing Projects' },
      { id: 'notifications', label: 'Notifications' },
    ],
  },
  STUDENT: {
    slug: 'student',
    label: 'Student',
    title: 'Student Builder Workspace',
    subtitle: 'Discover validated challenges, join teams, and deliver project milestones.',
    nav: [
      { id: 'overview', label: 'Overview' },
      { id: 'explore', label: 'Explore Challenges' },
      { id: 'teams', label: 'My Teams' },
      { id: 'projects', label: 'Projects & Milestones' },
      { id: 'students', label: 'Student Profile' },
      { id: 'notifications', label: 'Notifications' },
    ],
  },
  FACULTY_MENTOR: {
    slug: 'mentor',
    label: 'Faculty Mentor',
    title: 'Faculty Mentor Workspace',
    subtitle: 'Guide assigned student teams, review proposals, and track milestones.',
    nav: [
      { id: 'overview', label: 'Overview' },
      { id: 'teams', label: 'Assigned Teams' },
      { id: 'projects', label: 'Projects & Reviews' },
      { id: 'mentors', label: 'Mentor Profile' },
      { id: 'notifications', label: 'Notifications' },
    ],
  },
  INDUSTRY_PARTNER: {
    slug: 'industry',
    label: 'Industry Partner',
    title: 'Industry Partner Workspace',
    subtitle: 'Collaborate on approved challenges, mentor teams, and support delivery.',
    nav: [
      { id: 'overview', label: 'Overview' },
      { id: 'industry', label: 'Organization & Offers' },
      { id: 'explore', label: 'Approved Challenges' },
      { id: 'projects', label: 'Supported Projects' },
      { id: 'notifications', label: 'Notifications' },
    ],
  },
  PLATFORM_ADMIN: {
    slug: 'admin',
    label: 'Platform Administrator',
    title: 'Platform Admin Workspace',
    subtitle: 'Govern users, roles, institutional verification, analytics, and system health.',
    nav: [
      { id: 'overview', label: 'Command Center' },
      { id: 'admin-users', label: 'Users & Roles' },
      { id: 'admin-categories', label: 'Categories' },
      { id: 'explore', label: 'All Challenges' },
      { id: 'review-queue', label: 'Challenge Governance' },
      { id: 'university-profile', label: 'Institutions' },
      { id: 'teams', label: 'Teams & Proposals' },
      { id: 'projects', label: 'Projects & Milestones' },
      { id: 'industry', label: 'Industry Partners' },
      { id: 'analytics', label: 'Platform Analytics' },
      { id: 'monitoring', label: 'System Monitoring' },
      { id: 'notifications', label: 'Notifications' },
      { id: 'profile', label: 'Admin Profile' },
    ],
  },
}

export const SUPER_ADMIN_EMAIL = 'adeshkumarchaudhary52@gmail.com'

export function isSuperAdminUser(user?: { email?: string | null; roles?: AppRoleCode[] } | null): boolean {
  return Boolean(
    user?.email &&
      user.email.trim().toLowerCase() === SUPER_ADMIN_EMAIL &&
      user.roles?.includes('PLATFORM_ADMIN'),
  )
}

export function primaryRoleForUser(roles?: AppRoleCode[]): AppRoleCode {
  if (!roles?.length) return 'CITIZEN'
  if (roles.includes('PLATFORM_ADMIN')) return 'PLATFORM_ADMIN'
  if (roles.includes('GOVERNMENT_REVIEWER')) return 'GOVERNMENT_REVIEWER'
  if (roles.includes('UNIVERSITY_ADMIN')) return 'UNIVERSITY_ADMIN'
  if (roles.includes('FACULTY_MENTOR')) return 'FACULTY_MENTOR'
  if (roles.includes('STUDENT')) return 'STUDENT'
  if (roles.includes('INDUSTRY_PARTNER')) return 'INDUSTRY_PARTNER'
  return 'CITIZEN'
}

export function dashboardPathForRole(role: AppRoleCode, email?: string | null): string {
  if (role === 'PLATFORM_ADMIN' && email?.trim().toLowerCase() === SUPER_ADMIN_EMAIL) {
    return '/dashboard/super-admin'
  }
  return `/dashboard/${ROLE_META[role].slug}`
}

export function roleFromDashboardPath(pathname: string): AppRoleCode | null {
  const clean = pathname.replace(/\/+$/, '')
  const prefix = '/dashboard/'
  if (!clean.startsWith(prefix)) return null
  const slug = clean.slice(prefix.length).split('/')[0]
  if (slug === 'super-admin') return 'PLATFORM_ADMIN'
  const entry = (Object.entries(ROLE_META) as [AppRoleCode, (typeof ROLE_META)[AppRoleCode]][]).find(
    ([, meta]) => meta.slug === slug,
  )
  return entry ? entry[0] : null
}
