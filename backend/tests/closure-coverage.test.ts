import { beforeEach, describe, expect, it, vi } from "vitest";
import request from "supertest";
import { signAccessToken } from "../src/utils/auth.js";
import type { AppRoleCode } from "../src/generated/prisma/enums.js";

const ids = {
  student: "44444444-4444-4444-8444-444444444444",
  citizen: "11111111-1111-4111-8111-111111111111",
  uniAdmin: "33333333-3333-4333-8333-333333333333",
  platformAdmin: "77777777-7777-4777-8777-777777777777",
  uniA: "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb",
  challenge: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa",
  team: "eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee",
  proposal: "ffffffff-ffff-4fff-8fff-ffffffffffff",
  project: "12121212-1212-4121-8121-121212121212",
};

const prisma = vi.hoisted(() => ({
  user: { findFirst: vi.fn() },
  university: { count: vi.fn(), findMany: vi.fn(), findUnique: vi.fn() },
  universityMembership: { findFirst: vi.fn() },
  challenge: { findUnique: vi.fn(), update: vi.fn() },
  projectTeam: { findUnique: vi.fn(), create: vi.fn() },
  teamMember: { create: vi.fn(), findFirst: vi.fn() },
  projectProposal: { findUnique: vi.fn(), create: vi.fn(), update: vi.fn() },
  proposalReview: { create: vi.fn() },
  project: { findUnique: vi.fn(), create: vi.fn() },
  projectTestResult: { create: vi.fn() },
  $transaction: vi.fn(),
}));

vi.mock("../src/config/database.js", () => ({ getPrisma: () => prisma }));

import { app } from "../src/app.js";

function asRole(userId: string, role: AppRoleCode) {
  prisma.user.findFirst.mockResolvedValue({ id: userId, roles: [{ role: { code: role } }] });
  return signAccessToken(userId, [role]);
}

describe("Closure Coverage: UNI-005, TEAM-001, PROJ-001, PROJ-004", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    prisma.$transaction.mockImplementation(async (cb: (tx: typeof prisma) => unknown) => cb(prisma));
  });

  it("UNI-005: lists universities and hides member emails from non-managers", async () => {
    const token = asRole(ids.citizen, "CITIZEN");
    prisma.university.count.mockResolvedValue(1);
    prisma.university.findMany.mockResolvedValue([
      { id: ids.uniA, name: "National Tech", slug: "national-tech", country: "India", departments: [], expertise: [], _count: { memberships: 1, teams: 0 } },
    ]);
    const listRes = await request(app).get("/api/universities").set("Authorization", `Bearer ${token}`);
    expect(listRes.status).toBe(200);
    expect(listRes.body.data).toHaveLength(1);

    prisma.university.findUnique.mockResolvedValue({
      id: ids.uniA,
      name: "National Tech",
      slug: "national-tech",
      country: "India",
      departments: [],
      expertise: [],
      memberships: [{ id: "m1", role: "STUDENT", user: { id: ids.student, profile: { displayName: "Student A" } } }],
      aiMatches: [],
    });
    const detailRes = await request(app).get(`/api/universities/${ids.uniA}`).set("Authorization", `Bearer ${token}`);
    expect(detailRes.status).toBe(200);
    expect(detailRes.body.data.canManage).toBe(false);
    expect(JSON.stringify(detailRes.body.data.memberships)).not.toContain("email");
  });

  it("TEAM-001: creates team for active university member and rejects non-members", async () => {
    const stuToken = asRole(ids.student, "STUDENT");
    prisma.university.findUnique.mockResolvedValue({ id: ids.uniA });
    prisma.universityMembership.findFirst.mockResolvedValueOnce(null);
    const forbidden = await request(app)
      .post("/api/teams")
      .set("Authorization", `Bearer ${stuToken}`)
      .send({ name: "Water Watchers", universityId: ids.uniA });
    expect(forbidden.status).toBe(403);

    prisma.universityMembership.findFirst.mockResolvedValueOnce({ id: "m1" });
    prisma.challenge.findUnique.mockResolvedValue({ id: ids.challenge, status: "APPROVED" });
    prisma.projectTeam.create.mockResolvedValue({ id: ids.team, name: "Water Watchers", universityId: ids.uniA, status: "FORMING" });
    prisma.teamMember.create.mockResolvedValue({});
    const created = await request(app)
      .post("/api/teams")
      .set("Authorization", `Bearer ${stuToken}`)
      .send({ name: "Water Watchers", universityId: ids.uniA, challengeId: ids.challenge });
    expect(created.status).toBe(201);
    expect(prisma.teamMember.create).toHaveBeenCalledWith(expect.objectContaining({ data: expect.objectContaining({ userId: ids.student, role: "LEAD" }) }));
  });

  it("PROJ-001: submits proposal, approves it, and initializes project while moving challenge to IN_PROGRESS", async () => {
    const stuToken = asRole(ids.student, "STUDENT");
    prisma.challenge.findUnique.mockResolvedValue({ id: ids.challenge, status: "APPROVED" });
    prisma.projectTeam.findUnique.mockResolvedValue({ id: ids.team, universityId: ids.uniA, members: [{ userId: ids.student }] });
    prisma.universityMembership.findFirst.mockResolvedValue(null);
    prisma.projectProposal.create.mockResolvedValue({ id: ids.proposal, status: "SUBMITTED", requestedBudget: null });
    const propRes = await request(app)
      .post("/api/projects/proposals")
      .set("Authorization", `Bearer ${stuToken}`)
      .send({
        challengeId: ids.challenge,
        teamId: ids.team,
        title: "Smart Drain Sensor Network",
        summary: "Low-cost ultrasonic flood warning sensors.",
        description: "Deploy solar ultrasonic sensors across 12 drainage chokepoints with real-time alerts.",
      });
    expect(propRes.status).toBe(201);

    const adminToken = asRole(ids.platformAdmin, "PLATFORM_ADMIN");
    prisma.projectProposal.findUnique.mockResolvedValue({ id: ids.proposal, status: "SUBMITTED", team: { universityId: ids.uniA } });
    prisma.projectProposal.update.mockResolvedValue({ id: ids.proposal, status: "APPROVED", requestedBudget: null });
    prisma.proposalReview.create.mockResolvedValue({});
    expect((await request(app).post(`/api/projects/proposals/${ids.proposal}/approve`).set("Authorization", `Bearer ${adminToken}`)).status).toBe(200);

    prisma.projectProposal.findUnique.mockResolvedValue({
      id: ids.proposal,
      title: "Smart Drain Sensor Network",
      description: "Deploy solar ultrasonic sensors.",
      status: "APPROVED",
      challenge: { id: ids.challenge, status: "APPROVED" },
      team: { universityId: ids.uniA, members: [{ userId: ids.student, role: "LEAD" }] },
      project: null,
    });
    prisma.project.create.mockResolvedValue({ id: ids.project, title: "Smart Drain Sensor Network", status: "PLANNED" });
    prisma.challenge.update.mockResolvedValue({});
    const projRes = await request(app)
      .post("/api/projects")
      .set("Authorization", `Bearer ${adminToken}`)
      .send({ proposalId: ids.proposal });
    expect(projRes.status).toBe(201);
    expect(prisma.challenge.update).toHaveBeenCalledWith(expect.objectContaining({ data: { status: "IN_PROGRESS" } }));
  });

  it("PROJ-004: records test result for team member without auto-approving project", async () => {
    const stuToken = asRole(ids.student, "STUDENT");
    prisma.project.findUnique.mockResolvedValue({
      id: ids.project,
      proposal: { team: { universityId: ids.uniA, members: [{ userId: ids.student, role: "MEMBER" }], mentors: [] } },
    });
    prisma.projectTestResult.create.mockResolvedValue({ id: "tr-1", outcome: "PASSED", summary: "All 12 sensors reported within 2cm accuracy." });
    const res = await request(app)
      .post(`/api/projects/${ids.project}/test-results`)
      .set("Authorization", `Bearer ${stuToken}`)
      .send({ title: "Bench Calibration Test", outcome: "PASSED", summary: "All 12 sensors reported within 2cm accuracy." });
    expect(res.status).toBe(201);
  });
});
