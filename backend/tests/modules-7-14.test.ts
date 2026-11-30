import { beforeEach, describe, expect, it, vi } from "vitest";
import request from "supertest";
import { signAccessToken } from "../src/utils/auth.js";
import type { AppRoleCode } from "../src/generated/prisma/enums.js";

const ids = {
  citizen: "11111111-1111-4111-8111-111111111111",
  reviewer: "22222222-2222-4222-8222-222222222222",
  uniAdmin: "33333333-3333-4333-8333-333333333333",
  student: "44444444-4444-4444-8444-444444444444",
  mentor: "55555555-5555-4555-8555-555555555555",
  partner: "66666666-6666-4666-8666-666666666666",
  platformAdmin: "77777777-7777-4777-8777-777777777777",
  challenge: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa",
  uniA: "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb",
  uniB: "cccccccc-cccc-4ccc-8ccc-cccccccccccc",
  deptB: "dddddddd-dddd-4ddd-8ddd-dddddddddddd",
  team: "eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee",
  proposal: "ffffffff-ffff-4fff-8fff-ffffffffffff",
  project: "12121212-1212-4121-8121-121212121212",
  milestone: "34343434-3434-4343-8343-343434343434",
  collab: "56565656-5656-4565-8565-565656565656",
  notif: "78787878-7878-4787-8787-787878787878",
  aiCls: "90909090-9090-4909-8909-909090909090",
};

const prisma = vi.hoisted(() => ({
  user: { findFirst: vi.fn(), findUnique: vi.fn(), findMany: vi.fn() },
  userRole: { count: vi.fn() },
  userProfile: { findUnique: vi.fn(), upsert: vi.fn() },
  role: { findUnique: vi.fn() },
  challengeCategory: { findMany: vi.fn() },
  challengeLocation: { groupBy: vi.fn() },
  challenge: { count: vi.fn(), findMany: vi.fn(), findUnique: vi.fn(), findUniqueOrThrow: vi.fn(), update: vi.fn(), groupBy: vi.fn() },
  challengeReview: { findFirst: vi.fn(), create: vi.fn(), update: vi.fn(), groupBy: vi.fn(), findMany: vi.fn() },
  challengeStatusHistory: { create: vi.fn() },
  comment: { create: vi.fn(), findMany: vi.fn() },
  notification: { create: vi.fn(), createMany: vi.fn(), count: vi.fn(), findMany: vi.fn(), findFirst: vi.fn(), update: vi.fn(), updateMany: vi.fn(), delete: vi.fn() },
  aIClassification: { findUnique: vi.fn(), update: vi.fn() },
  university: { findUnique: vi.fn(), create: vi.fn(), count: vi.fn(), findMany: vi.fn(), update: vi.fn() },
  universityDepartment: { findFirst: vi.fn() },
  universityExpertise: { groupBy: vi.fn() },
  universityMembership: { findFirst: vi.fn(), findUnique: vi.fn(), findMany: vi.fn(), create: vi.fn() },
  projectTeam: { findUnique: vi.fn(), create: vi.fn(), findMany: vi.fn(), count: vi.fn(), findFirst: vi.fn() },
  teamMember: { findFirst: vi.fn(), findUnique: vi.fn(), upsert: vi.fn(), update: vi.fn() },
  teamMentor: { findUnique: vi.fn(), create: vi.fn() },
  industryPartner: { findUnique: vi.fn(), create: vi.fn(), count: vi.fn(), findMany: vi.fn(), update: vi.fn(), groupBy: vi.fn() },
  collaborationRequest: { create: vi.fn(), findUnique: vi.fn(), update: vi.fn(), count: vi.fn(), findMany: vi.fn(), groupBy: vi.fn() },
  partnerSupport: { create: vi.fn(), count: vi.fn(), findMany: vi.fn(), groupBy: vi.fn() },
  projectProposal: { findUnique: vi.fn(), create: vi.fn(), update: vi.fn(), findMany: vi.fn() },
  proposalReview: { create: vi.fn() },
  project: { findUnique: vi.fn(), create: vi.fn(), count: vi.fn(), findMany: vi.fn(), groupBy: vi.fn(), update: vi.fn() },
  projectMilestone: { aggregate: vi.fn(), create: vi.fn(), findFirst: vi.fn(), delete: vi.fn(), groupBy: vi.fn(), count: vi.fn() },
  projectDeliverable: { groupBy: vi.fn() },
  projectApproval: { count: vi.fn(), findFirst: vi.fn(), create: vi.fn() },
  projectTestResult: { create: vi.fn() },
  projectImplementation: { upsert: vi.fn(), groupBy: vi.fn() },
  aIUniversityMatch: { findFirst: vi.fn() },
  $transaction: vi.fn(),
}));

vi.mock("../src/config/database.js", () => ({ getPrisma: () => prisma }));

import { app } from "../src/app.js";

function asRole(userId: string, role: AppRoleCode) {
  prisma.user.findFirst.mockResolvedValue({ id: userId, roles: [{ role: { code: role } }] });
  return signAccessToken(userId, [role]);
}

describe("Modules 6-14 API Integration Coverage", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    prisma.$transaction.mockImplementation(async (cb: (tx: typeof prisma) => unknown) => cb(prisma));
  });

  it("CHALLENGE-007: returns 503 for upload-url when private storage is unconfigured", async () => {
    const token = asRole(ids.citizen, "CITIZEN");
    prisma.challenge.findUnique.mockResolvedValue({ id: ids.challenge, creatorId: ids.citizen, status: "SUBMITTED" });
    const res = await request(app)
      .post(`/api/challenges/${ids.challenge}/attachments/upload-url`)
      .set("Authorization", `Bearer ${token}`)
      .send({ fileName: "evidence.pdf", mediaType: "application/pdf", sizeBytes: 1024 });
    expect(res.status).toBe(503);
  });

  it("GOV-001..008: enforces queue RBAC, self-review block, transitions, and internal comment privacy", async () => {
    const revToken = asRole(ids.reviewer, "GOVERNMENT_REVIEWER");
    prisma.challenge.count.mockResolvedValue(1);
    prisma.challenge.findMany.mockResolvedValue([]);
    prisma.challenge.groupBy.mockResolvedValue([]);
    expect((await request(app).get("/api/government/challenges").set("Authorization", `Bearer ${revToken}`)).status).toBe(200);

    // Self-review blocked (GOV-004)
    prisma.challenge.findUnique.mockResolvedValueOnce({ id: ids.challenge, creatorId: ids.reviewer, status: "SUBMITTED" });
    expect((await request(app).post(`/api/government/challenges/${ids.challenge}/start-review`).set("Authorization", `Bearer ${revToken}`)).status).toBe(403);

    // Start review (GOV-003)
    prisma.challenge.findUnique.mockResolvedValueOnce({ id: ids.challenge, creatorId: ids.citizen, status: "SUBMITTED" });
    prisma.challenge.findUniqueOrThrow.mockResolvedValueOnce({ id: ids.challenge, status: "UNDER_REVIEW", attachments: [] });
    expect((await request(app).post(`/api/government/challenges/${ids.challenge}/start-review`).set("Authorization", `Bearer ${revToken}`)).status).toBe(200);

    // Reject validation (GOV-006)
    expect((await request(app).post(`/api/government/challenges/${ids.challenge}/reject`).set("Authorization", `Bearer ${revToken}`).send({ reason: "short" })).status).toBe(400);

    // Approve & notify (GOV-005)
    prisma.challenge.findUnique.mockResolvedValueOnce({ id: ids.challenge, creatorId: ids.citizen, status: "UNDER_REVIEW", title: "Flooding" });
    prisma.challengeReview.findFirst.mockResolvedValueOnce(null);
    prisma.challenge.findUniqueOrThrow.mockResolvedValueOnce({ id: ids.challenge, status: "APPROVED", attachments: [] });
    expect((await request(app).post(`/api/government/challenges/${ids.challenge}/approve`).set("Authorization", `Bearer ${revToken}`).send({ priority: "HIGH" })).status).toBe(200);
    expect(prisma.notification.create).toHaveBeenCalled();

    // Request changes (GOV-007)
    prisma.challenge.findUnique.mockResolvedValueOnce({ id: ids.challenge, creatorId: ids.citizen, status: "UNDER_REVIEW", title: "Flooding" });
    prisma.challengeReview.findFirst.mockResolvedValueOnce(null);
    prisma.challenge.findUniqueOrThrow.mockResolvedValueOnce({ id: ids.challenge, status: "NEEDS_INFORMATION", attachments: [] });
    expect((await request(app).post(`/api/government/challenges/${ids.challenge}/request-changes`).set("Authorization", `Bearer ${revToken}`).send({ message: "Please attach exact street coordinates." })).status).toBe(200);

    // Comments (GOV-008)
    prisma.challenge.findUnique.mockResolvedValue({ id: ids.challenge });
    prisma.comment.findMany.mockResolvedValue([]);
    expect((await request(app).get(`/api/government/challenges/${ids.challenge}/comments`).set("Authorization", `Bearer ${revToken}`)).status).toBe(200);
  });

  it("AI-005..006: reviewer can accept AI classification; citizen cannot trigger duplicate detection", async () => {
    const revToken = asRole(ids.reviewer, "GOVERNMENT_REVIEWER");
    prisma.aIClassification.findUnique.mockResolvedValue({ id: ids.aiCls });
    prisma.aIClassification.update.mockResolvedValue({ id: ids.aiCls, reviewState: "ACCEPTED" });
    const acceptRes = await request(app)
      .post(`/api/ai/classifications/${ids.aiCls}/decision`)
      .set("Authorization", `Bearer ${revToken}`)
      .send({ decision: "ACCEPTED" });
    expect(acceptRes.status).toBe(200);

    const citToken = asRole(ids.citizen, "CITIZEN");
    expect((await request(app).post(`/api/ai/challenges/${ids.challenge}/detect-duplicates`).set("Authorization", `Bearer ${citToken}`)).status).toBe(403);
  });

  it("UNI-001..005: enforces university creation, cross-university isolation, and same-uni department invariant", async () => {
    const adminToken = asRole(ids.platformAdmin, "PLATFORM_ADMIN");
    prisma.university.create.mockResolvedValue({ id: ids.uniA, name: "National Tech", slug: "national-tech", country: "India" });
    expect((await request(app).post("/api/universities").set("Authorization", `Bearer ${adminToken}`).send({ name: "National Tech", country: "India" })).status).toBe(201);

    // Cross-university blocked (UNI-003)
    const uniAdminToken = asRole(ids.uniAdmin, "UNIVERSITY_ADMIN");
    prisma.university.findUnique.mockResolvedValue({ id: ids.uniB });
    prisma.universityMembership.findFirst.mockResolvedValue(null);
    expect((await request(app).patch(`/api/universities/${ids.uniB}`).set("Authorization", `Bearer ${uniAdminToken}`).send({ name: "Hacked" })).status).toBe(403);

    // Same-university department invariant (UNI-004)
    prisma.university.findUnique.mockResolvedValue({ id: ids.uniA });
    prisma.universityMembership.findFirst.mockResolvedValue({ id: "m1" });
    prisma.user.findUnique.mockResolvedValue({ id: ids.student });
    prisma.universityDepartment.findFirst.mockResolvedValue(null);
    expect((await request(app).post(`/api/universities/${ids.uniA}/memberships`).set("Authorization", `Bearer ${uniAdminToken}`).send({ email: "s@uni.edu", role: "STUDENT", departmentId: ids.deptB })).status).toBe(400);
  });

  it("TALENT-001..002 & TEAM-001..004: enforces student/mentor profiles, team capacity, and mentor assignment", async () => {
    const stuToken = asRole(ids.student, "STUDENT");
    prisma.userProfile.findUnique.mockResolvedValue(null);
    prisma.userProfile.upsert.mockResolvedValue({});
    prisma.user.findFirst.mockResolvedValueOnce({ id: ids.student, roles: [{ role: { code: "STUDENT" } }] })
      .mockResolvedValueOnce({ id: ids.student, email: "s@u.edu", profile: { displayName: "Student A", bio: "{}" }, universityMemberships: [], teamMemberships: [] });
    expect((await request(app).post("/api/students/profile").set("Authorization", `Bearer ${stuToken}`).send({ displayName: "Student A", skills: ["TS"] })).status).toBe(201);

    // Cross-university join request blocked (TEAM-002)
    asRole(ids.student, "STUDENT");
    prisma.projectTeam.findUnique.mockResolvedValue({ id: ids.team, universityId: ids.uniA, status: "FORMING", members: [] });
    prisma.universityMembership.findFirst.mockResolvedValue(null);
    expect((await request(app).post(`/api/teams/${ids.team}/join-request`).set("Authorization", `Bearer ${stuToken}`)).status).toBe(403);

    // Team capacity 8 enforced (TEAM-003)
    const adminToken = asRole(ids.platformAdmin, "PLATFORM_ADMIN");
    prisma.projectTeam.findUnique.mockResolvedValue({
      id: ids.team,
      universityId: ids.uniA,
      members: Array.from({ length: 8 }, (_, i) => ({ userId: `u-${i}` })),
    });
    expect((await request(app).post(`/api/teams/${ids.team}/members/${ids.student}/approve`).set("Authorization", `Bearer ${adminToken}`)).status).toBe(409);

    // Mentor approval (TEAM-004)
    const mentorToken = asRole(ids.mentor, "FACULTY_MENTOR");
    prisma.projectTeam.findUnique.mockResolvedValue({ id: ids.team, name: "Team X", universityId: ids.uniA });
    prisma.universityMembership.findFirst.mockResolvedValue(null);
    prisma.user.findFirst
      .mockResolvedValueOnce({ id: ids.mentor, roles: [{ role: { code: "FACULTY_MENTOR" } }] })
      .mockResolvedValueOnce({ id: ids.mentor });
    prisma.teamMentor.findUnique.mockResolvedValue(null);
    prisma.teamMentor.create.mockResolvedValue({ teamId: ids.team, mentorId: ids.mentor });
    expect((await request(app).post(`/api/teams/${ids.team}/mentors/${ids.mentor}/approve`).set("Authorization", `Bearer ${mentorToken}`)).status).toBe(200);
  });

  it("IND-001..005: blocks self-verification and supports collaboration & decimal support offers", async () => {
    const partnerId = "f1f1f1f1-f1f1-4f1f-8f1f-f1f1f1f1f1f1";
    const partnerToken = asRole(ids.partner, "INDUSTRY_PARTNER");
    prisma.industryPartner.findUnique.mockResolvedValue({ id: partnerId, userId: ids.partner, user: { profile: { bio: "{}" } } });
    expect((await request(app).patch(`/api/industry/partners/${partnerId}`).set("Authorization", `Bearer ${partnerToken}`).send({ verified: true })).status).toBe(403);

    prisma.industryPartner.findUnique.mockResolvedValue({ id: partnerId });
    prisma.challenge.findUnique.mockResolvedValue({ id: ids.challenge, status: "APPROVED", title: "Water" });
    prisma.collaborationRequest.create.mockResolvedValue({ id: ids.collab, status: "REQUESTED", partner: { id: partnerId, organizationName: "Acme" }, challenge: { id: ids.challenge, title: "Water" } });
    prisma.projectTeam.findMany.mockResolvedValue([]);
    expect((await request(app).post("/api/industry/collaborations").set("Authorization", `Bearer ${partnerToken}`).send({ challengeId: ids.challenge, supportType: "FUNDING", details: "Providing lab sensors and funding." })).status).toBe(201);

    const adminToken = asRole(ids.platformAdmin, "PLATFORM_ADMIN");
    prisma.collaborationRequest.findUnique.mockResolvedValue({ id: ids.collab, status: "REQUESTED", challengeId: ids.challenge, requestedById: ids.partner, challenge: { title: "Water" } });
    prisma.collaborationRequest.update.mockResolvedValue({ id: ids.collab, status: "ACCEPTED" });
    expect((await request(app).post(`/api/industry/collaborations/${ids.collab}/approve`).set("Authorization", `Bearer ${adminToken}`)).status).toBe(200);

    asRole(ids.partner, "INDUSTRY_PARTNER");
    prisma.industryPartner.findUnique.mockResolvedValue({ id: partnerId });
    prisma.project.findUnique.mockResolvedValue({ id: ids.project });
    prisma.partnerSupport.create.mockResolvedValue({ id: "s1", amount: "50000.00", currency: "INR" });
    expect((await request(app).post("/api/industry/supports").set("Authorization", `Bearer ${partnerToken}`).send({ projectId: ids.project, supportType: "FUNDING", amount: 50000, currency: "INR" })).status).toBe(201);
  });

  it("PROJ-001..006: enforces proposal->project lifecycle, milestone deletion block, and approval gate for implementation", async () => {
    const adminToken = asRole(ids.platformAdmin, "PLATFORM_ADMIN");

    // Duplicate project blocked (PROJ-002)
    prisma.projectProposal.findUnique.mockResolvedValue({
      id: ids.proposal,
      status: "APPROVED",
      challenge: { id: ids.challenge, status: "APPROVED" },
      team: { universityId: ids.uniA, members: [] },
      project: { id: ids.project },
    });
    expect((await request(app).post("/api/projects").set("Authorization", `Bearer ${adminToken}`).send({ proposalId: ids.proposal })).status).toBe(409);

    // Completed milestone delete blocked (PROJ-003)
    prisma.project.findUnique.mockResolvedValue({
      id: ids.project,
      proposal: { team: { universityId: ids.uniA, members: [], mentors: [] } },
    });
    prisma.projectMilestone.findFirst.mockResolvedValue({ id: ids.milestone, status: "COMPLETED" });
    expect((await request(app).delete(`/api/projects/${ids.project}/milestones/${ids.milestone}`).set("Authorization", `Bearer ${adminToken}`)).status).toBe(409);

    // Implementation without APPROVED ProjectApproval blocked (PROJ-005)
    prisma.projectApproval.findFirst.mockResolvedValue(null);
    expect((await request(app).post(`/api/projects/${ids.project}/implementation`).set("Authorization", `Bearer ${adminToken}`).send({ status: "PLANNED" })).status).toBe(409);

    // Implementation allowed after approval (PROJ-006)
    prisma.projectApproval.findFirst.mockResolvedValue({ id: "appr-1" });
    prisma.projectImplementation.upsert.mockResolvedValue({ id: "impl-1", status: "IN_PROGRESS" });
    expect((await request(app).post(`/api/projects/${ids.project}/implementation`).set("Authorization", `Bearer ${adminToken}`).send({ status: "IN_PROGRESS" })).status).toBe(201);
  });

  it("NOTIF-001..003 & ANALYTICS-001..004: enforces notification ownership and analytics RBAC/empty handling", async () => {
    const citToken = asRole(ids.citizen, "CITIZEN");
    prisma.notification.count.mockResolvedValue(2);
    prisma.notification.findMany.mockResolvedValue([]);
    expect((await request(app).get("/api/notifications").set("Authorization", `Bearer ${citToken}`)).status).toBe(200);

    // Other user's notification returns 404 (NOTIF-002)
    prisma.notification.findFirst.mockResolvedValue(null);
    expect((await request(app).patch(`/api/notifications/${ids.notif}/read`).set("Authorization", `Bearer ${citToken}`)).status).toBe(404);

    // Mark all read (NOTIF-003)
    prisma.notification.updateMany.mockResolvedValue({ count: 2 });
    expect((await request(app).patch("/api/notifications/read-all").set("Authorization", `Bearer ${citToken}`)).status).toBe(200);

    // Analytics RBAC & validation (ANALYTICS-002, 003, 004)
    prisma.challenge.count.mockResolvedValue(0);
    prisma.university.count.mockResolvedValue(0);
    prisma.userRole.count.mockResolvedValue(0);
    prisma.project.count.mockResolvedValue(0);
    prisma.industryPartner.count.mockResolvedValue(0);
    expect((await request(app).get("/api/analytics/overview?range=30d").set("Authorization", `Bearer ${citToken}`)).status).toBe(200);
    expect((await request(app).get("/api/analytics/government").set("Authorization", `Bearer ${citToken}`)).status).toBe(403);
    expect((await request(app).get("/api/analytics/challenges?range=999d").set("Authorization", `Bearer ${citToken}`)).status).toBe(400);

    const revToken = asRole(ids.reviewer, "GOVERNMENT_REVIEWER");
    prisma.challengeReview.groupBy.mockResolvedValue([]);
    prisma.challengeReview.findMany.mockResolvedValue([]);
    const govEmpty = await request(app).get("/api/analytics/government").set("Authorization", `Bearer ${revToken}`);
    expect(govEmpty.status).toBe(200);
    expect(govEmpty.body.data.averageReviewHours).toBeNull();
  });
});
