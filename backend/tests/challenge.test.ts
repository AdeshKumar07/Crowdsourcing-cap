import { beforeEach, describe, expect, it, vi } from "vitest";
import request from "supertest";
import { signAccessToken } from "../src/utils/auth.js";

const userId = "2f0a1096-80c6-46a1-a7e8-fb9d4ee99b01";
const challengeId = "463b50ad-7242-4726-a904-389e65ac87a9";
const categoryId = "bf6b9655-6d70-44fb-8ff3-3b3b4f1124ce";
const mock = vi.hoisted(() => ({
  user: { findFirst: vi.fn() },
  challengeCategory: { findFirst: vi.fn(), findMany: vi.fn() },
  challenge: { create: vi.fn(), findUnique: vi.fn(), findUniqueOrThrow: vi.fn(), count: vi.fn(), findMany: vi.fn(), update: vi.fn() },
  challengeLocation: { upsert: vi.fn() },
  tag: { upsert: vi.fn() },
  challengeTag: { createMany: vi.fn(), deleteMany: vi.fn() },
  challengeStatusHistory: { create: vi.fn() },
  $transaction: vi.fn(),
}));

vi.mock("../src/config/database.js", () => ({ getPrisma: () => mock }));
import { app } from "../src/app.js";

const token = signAccessToken(userId, ["CITIZEN"]);
const challengeRecord = { id: challengeId, title: "Improve neighborhood flood drainage", status: "SUBMITTED", category: { name: "Infrastructure" }, creator: { profile: { displayName: "Example" } }, location: { country: "India" }, tags: [], attachments: [], statusHistory: [] };
const validBody = { title: "Improve neighborhood flood drainage", description: "Heavy rain floods homes and blocks access to the local clinic every monsoon season.", categoryId, location: { country: "India", city: "Pune" }, tags: ["flooding", "public safety"] };

describe("challenge management API", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mock.user.findFirst.mockResolvedValue({ id: userId, roles: [{ role: { code: "CITIZEN" } }] });
  });

  it("requires a citizen token and records challenge plus initial status history atomically", async () => {
    expect((await request(app).post("/api/challenges").send(validBody)).status).toBe(401);
    mock.challengeCategory.findFirst.mockResolvedValue({ id: categoryId });
    mock.challenge.create.mockResolvedValue({ id: challengeId });
    mock.tag.upsert.mockImplementation(async ({ create }: { create: { slug: string; name: string } }) => ({ id: create.slug, ...create }));
    mock.challenge.findUniqueOrThrow.mockResolvedValue(challengeRecord);
    const tx = { challenge: mock.challenge, challengeLocation: mock.challengeLocation, tag: mock.tag, challengeTag: mock.challengeTag, challengeStatusHistory: mock.challengeStatusHistory };
    mock.$transaction.mockImplementation(async (callback: (client: typeof tx) => unknown) => callback(tx));

    const response = await request(app).post("/api/challenges").set("Authorization", `Bearer ${token}`).send(validBody);
    expect(response.status).toBe(201);
    expect(mock.challenge.create).toHaveBeenCalledWith(expect.objectContaining({ data: expect.objectContaining({ creatorId: userId, source: "CITIZEN", priority: "MEDIUM", status: "SUBMITTED" }) }));
    expect(mock.challengeStatusHistory.create).toHaveBeenCalledWith(expect.objectContaining({ data: expect.objectContaining({ fromStatus: null, toStatus: "SUBMITTED", changedById: userId }) }));
  });

  it("rejects malformed and reviewer-controlled creation fields", async () => {
    const response = await request(app).post("/api/challenges").set("Authorization", `Bearer ${token}`).send({ ...validBody, status: "APPROVED", priority: "CRITICAL", creatorId: "attacker" });
    expect(response.status).toBe(400);
    expect(mock.challenge.create).not.toHaveBeenCalled();
  });

  it("returns only active category choices", async () => {
    mock.challengeCategory.findMany.mockResolvedValue([{ id: categoryId, name: "Infrastructure", slug: "infrastructure" }]);
    const response = await request(app).get("/api/challenges/categories").set("Authorization", `Bearer ${token}`);
    expect(response.status).toBe(200);
    expect(response.body.data).toHaveLength(1);
    expect(mock.challengeCategory.findMany).toHaveBeenCalledWith(expect.objectContaining({ where: { isActive: true } }));
  });

  it("lists with bounded pagination and constrains citizen visibility to own or public challenges", async () => {
    mock.challenge.count.mockResolvedValue(1);
    mock.challenge.findMany.mockResolvedValue([challengeRecord]);
    const response = await request(app).get("/api/challenges?page=2&pageSize=1&search=flood&location=Pune&sort=oldest").set("Authorization", `Bearer ${token}`);
    expect(response.status).toBe(200);
    expect(response.body.pagination).toEqual({ page: 2, pageSize: 1, total: 1, pages: 1 });
    const where = mock.challenge.findMany.mock.calls[0]![0].where;
    expect(where.AND[0].OR).toEqual(expect.arrayContaining([{ creatorId: userId }, { status: { in: ["APPROVED", "IN_PROGRESS", "COMPLETED"] } }]));
    expect(mock.challenge.findMany.mock.calls[0]![0]).toMatchObject({ skip: 1, take: 1, orderBy: { createdAt: "asc" } });
  });

  it("hides restricted detail from non-owners and rejects protected-field updates", async () => {
    mock.challenge.findUnique.mockResolvedValue({ ...challengeRecord, creatorId: "8c2d7445-4b60-4cf0-a116-761340db5d01", status: "SUBMITTED" });
    expect((await request(app).get(`/api/challenges/${challengeId}`).set("Authorization", `Bearer ${token}`)).status).toBe(404);
    const response = await request(app).patch(`/api/challenges/${challengeId}`).set("Authorization", `Bearer ${token}`).send({ status: "APPROVED" });
    expect(response.status).toBe(400);
    expect(mock.challenge.update).not.toHaveBeenCalled();
  });

  it("updates permitted fields only for the creator while the workflow allows it", async () => {
    mock.challenge.findUnique.mockResolvedValue({ id: challengeId, creatorId: userId, status: "DRAFT" });
    mock.challenge.findUniqueOrThrow.mockResolvedValue(challengeRecord);
    mock.$transaction.mockImplementation(async (callback: (client: typeof mock) => unknown) => callback(mock));
    const response = await request(app).patch(`/api/challenges/${challengeId}`).set("Authorization", `Bearer ${token}`).send({ title: "Improve local flood drainage quickly" });
    expect(response.status).toBe(200);
    expect(mock.challenge.update).toHaveBeenCalledWith({ where: { id: challengeId }, data: { title: "Improve local flood drainage quickly" } });
    mock.challenge.findUnique.mockResolvedValue({ id: challengeId, creatorId: "8c2d7445-4b60-4cf0-a116-761340db5d01", status: "DRAFT" });
    const notOwner = await request(app).patch(`/api/challenges/${challengeId}`).set("Authorization", `Bearer ${token}`).send({ title: "Improve local flood drainage quickly" });
    expect(notOwner.status).toBe(403);
  });

  it("archives an owned submission and writes matching status history in one transaction", async () => {
    mock.challenge.findUnique.mockResolvedValue({ id: challengeId, creatorId: userId, status: "SUBMITTED" });
    const tx = { challenge: mock.challenge, challengeStatusHistory: mock.challengeStatusHistory };
    mock.$transaction.mockImplementation(async (callback: (client: typeof tx) => unknown) => callback(tx));
    const response = await request(app).delete(`/api/challenges/${challengeId}`).set("Authorization", `Bearer ${token}`);
    expect(response.status).toBe(204);
    expect(mock.challenge.update).toHaveBeenCalledWith({ where: { id: challengeId }, data: { status: "ARCHIVED" } });
    expect(mock.challengeStatusHistory.create).toHaveBeenCalledWith(expect.objectContaining({ data: expect.objectContaining({ fromStatus: "SUBMITTED", toStatus: "ARCHIVED", changedById: userId }) }));
  });
});
