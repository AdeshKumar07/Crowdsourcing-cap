import { z } from "zod";
import { Prisma } from "../generated/prisma/client.js";
import { AIReviewState, AppRoleCode, ChallengePriority, ChallengeStatus, NotificationType } from "../generated/prisma/enums.js";
import { aiServiceBaseUrl, env } from "../config/env.js";
import { getPrisma } from "../config/database.js";
import { recordAiCall } from "./monitoring.service.js";
import { notifyUser } from "./notification.service.js";

export class AiServiceUnavailableError extends Error {
  constructor(message = "AI service is currently unavailable.") {
    super(message);
  }
}

export class AiNotFoundError extends Error {
  constructor(message = "Challenge or AI record not found.") {
    super(message);
  }
}

export class AiForbiddenError extends Error {
  constructor(message = "You do not have permission to access AI insights for this challenge.") {
    super(message);
  }
}

const classifyResponseSchema = z.object({
  suggested_category_id: z.string().nullable().optional(),
  suggested_category: z.string(),
  confidence: z.number().min(0).max(1),
  reasoning: z.string(),
  keywords: z.array(z.string()).default([]),
  needs_human_review: z.boolean(),
  model_name: z.string(),
  model_version: z.string(),
});

const prioritizeResponseSchema = z.object({
  suggested_priority: z.enum(["LOW", "MEDIUM", "HIGH", "CRITICAL"]),
  confidence: z.number().min(0).max(1),
  reasoning: z.string(),
  impact_summary: z.string(),
  risk_indicators: z.array(z.string()).default([]),
  insufficient_information: z.boolean(),
  model_name: z.string(),
  model_version: z.string(),
});

const duplicateResponseSchema = z.object({
  matches: z.array(
    z.object({
      candidate_challenge_id: z.string().uuid(),
      similarity_score: z.number().min(0).max(1),
      explanation: z.string(),
    }),
  ),
  model_name: z.string(),
  model_version: z.string(),
});

const universityResponseSchema = z.object({
  recommendations: z.array(
    z.object({
      university_id: z.string().uuid(),
      score: z.number().min(0).max(1),
      relevant_expertise: z.array(z.string()).default([]),
      match_explanation: z.string(),
      missing_capabilities: z.array(z.string()).default([]),
    }),
  ),
  model_name: z.string(),
  model_version: z.string(),
});

async function postToAiService<T>(path: string, body: unknown, schema: z.ZodType<T>): Promise<T> {
  const startedAt = Date.now();
  let response: Response;
  try {
    response = await fetch(new URL(path, aiServiceBaseUrl), {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        ...(env.AI_SERVICE_TOKEN ? { "X-AI-Service-Token": env.AI_SERVICE_TOKEN } : {}),
      },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(env.AI_REQUEST_TIMEOUT_SECONDS * 1000),
    });
  } catch (err) {
    const timedOut = err instanceof Error && (err.name === "TimeoutError" || err.name === "AbortError");
    recordAiCall({ ok: false, durationMs: Date.now() - startedAt, timedOut });
    throw new AiServiceUnavailableError("Unable to reach the AI microservice.");
  }

  if (!response.ok) {
    recordAiCall({ ok: false, durationMs: Date.now() - startedAt });
    const errPayload = (await response.json().catch(() => ({}))) as { detail?: string };
    throw new AiServiceUnavailableError(errPayload.detail ?? `AI service returned HTTP ${response.status}.`);
  }

  const raw: unknown = await response.json();
  recordAiCall({ ok: true, durationMs: Date.now() - startedAt });
  return schema.parse(raw);
}

function formatLocation(location: { city?: string | null; region?: string | null; country?: string | null } | null): string | null {
  if (!location) return null;
  const parts = [location.city, location.region, location.country].filter(Boolean);
  return parts.length ? parts.join(", ") : null;
}

const staffRoles: AppRoleCode[] = [AppRoleCode.GOVERNMENT_REVIEWER, AppRoleCode.PLATFORM_ADMIN];
const publicStatuses: ChallengeStatus[] = [ChallengeStatus.APPROVED, ChallengeStatus.IN_PROGRESS, ChallengeStatus.COMPLETED];

async function assertCanViewChallenge(challengeId: string, userId: string, roles: AppRoleCode[]) {
  const challenge = await getPrisma().challenge.findUnique({
    where: { id: challengeId },
    select: { id: true, creatorId: true, status: true },
  });
  if (!challenge) throw new AiNotFoundError("Challenge not found.");
  const isStaff = roles.some((r) => staffRoles.includes(r));
  if (!isStaff && challenge.creatorId !== userId && !publicStatuses.includes(challenge.status)) {
    throw new AiForbiddenError();
  }
  return challenge;
}

export async function runChallengeClassificationAndPriority(challengeId: string) {
  const db = getPrisma();
  const [challenge, categories] = await Promise.all([
    db.challenge.findUnique({
      where: { id: challengeId },
      include: {
        category: { select: { id: true, name: true } },
        location: true,
        _count: { select: { attachments: true } },
      },
    }),
    db.challengeCategory.findMany({
      where: { isActive: true },
      select: { id: true, name: true, slug: true, description: true },
    }),
  ]);
  if (!challenge) throw new AiNotFoundError("Challenge not found.");
  if (!categories.length) throw new AiServiceUnavailableError("No active challenge categories available.");

  const locationSummary = formatLocation(challenge.location);
  const [classification, prioritization] = await Promise.all([
    postToAiService(
      "/api/ai/classify",
      {
        challenge_id: challenge.id,
        title: challenge.title,
        description: challenge.description,
        categories,
      },
      classifyResponseSchema,
    ),
    postToAiService(
      "/api/ai/prioritize",
      {
        challenge_id: challenge.id,
        title: challenge.title,
        description: challenge.description,
        category_name: challenge.category.name,
        location_summary: locationSummary,
        attachment_count: challenge._count.attachments,
      },
      prioritizeResponseSchema,
    ),
  ]);

  const saved = await db.aIClassification.create({
    data: {
      challengeId: challenge.id,
      suggestedCategoryId: classification.suggested_category_id ?? null,
      suggestedCategory: classification.suggested_category.slice(0, 180),
      suggestedPriority: prioritization.suggested_priority as ChallengePriority,
      confidence: new Prisma.Decimal(classification.confidence.toFixed(4)),
      modelName: classification.model_name.slice(0, 120),
      modelVersion: classification.model_version.slice(0, 80),
      explanation: classification.reasoning,
      metadata: {
        keywords: classification.keywords,
        needsHumanReview: classification.needs_human_review,
        priorityConfidence: prioritization.confidence,
        priorityReasoning: prioritization.reasoning,
        impactSummary: prioritization.impact_summary,
        riskIndicators: prioritization.risk_indicators,
        insufficientInformation: prioritization.insufficient_information,
      } as Prisma.InputJsonValue,
      reviewState: AIReviewState.PENDING,
    },
    include: {
      suggestedCategoryRef: { select: { id: true, name: true, slug: true } },
    },
  });

  await notifyUser({
    userId: challenge.creatorId,
    type: NotificationType.CHALLENGE_UPDATE,
    title: `AI analysis completed: ${challenge.title}`,
    body: `Suggested category: ${saved.suggestedCategory}. Suggestions remain pending human review.`,
    data: { challengeId: challenge.id, classificationId: saved.id },
  });

  return saved;
}

export function triggerBackgroundAiAnalysis(challengeId: string): void {
  void runChallengeClassificationAndPriority(challengeId).catch((err) => {
    const msg = err instanceof Error ? err.message : "Unknown AI error";
    console.warn(`Background AI analysis skipped for challenge ${challengeId}: ${msg}`);
  });
}

export async function detectChallengeDuplicates(challengeId: string) {
  const db = getPrisma();
  const source = await db.challenge.findUnique({
    where: { id: challengeId },
    include: { category: { select: { name: true } }, location: true },
  });
  if (!source) throw new AiNotFoundError("Challenge not found.");

  const candidates = await db.challenge.findMany({
    where: {
      id: { not: source.id },
      status: { notIn: [ChallengeStatus.DRAFT, ChallengeStatus.ARCHIVED] },
    },
    orderBy: { createdAt: "desc" },
    take: 40,
    include: { category: { select: { name: true } }, location: true },
  });

  const aiResult = await postToAiService(
    "/api/ai/detect-duplicates",
    {
      source_challenge_id: source.id,
      title: source.title,
      description: source.description,
      category_name: source.category.name,
      location_summary: formatLocation(source.location),
      candidates: candidates.map((c) => ({
        id: c.id,
        title: c.title,
        description: c.description.slice(0, 2000),
        category_name: c.category.name,
        location_summary: formatLocation(c.location),
      })),
    },
    duplicateResponseSchema,
  );

  const savedMatches = await Promise.all(
    aiResult.matches.map((match) =>
      db.aIDuplicateMatch.upsert({
        where: {
          sourceChallengeId_candidateChallengeId_modelName_modelVersion: {
            sourceChallengeId: source.id,
            candidateChallengeId: match.candidate_challenge_id,
            modelName: aiResult.model_name.slice(0, 120),
            modelVersion: aiResult.model_version.slice(0, 80),
          },
        },
        create: {
          sourceChallengeId: source.id,
          candidateChallengeId: match.candidate_challenge_id,
          similarityScore: new Prisma.Decimal(match.similarity_score.toFixed(4)),
          modelName: aiResult.model_name.slice(0, 120),
          modelVersion: aiResult.model_version.slice(0, 80),
          reviewState: AIReviewState.PENDING,
        },
        update: {
          similarityScore: new Prisma.Decimal(match.similarity_score.toFixed(4)),
        },
        include: {
          candidateChallenge: { select: { id: true, title: true, status: true } },
        },
      }),
    ),
  );

  return savedMatches.map((m) => ({
    ...m,
    explanation: aiResult.matches.find((x) => x.candidate_challenge_id === m.candidateChallengeId)?.explanation ?? null,
  }));
}

export async function recommendChallengeUniversities(challengeId: string) {
  const db = getPrisma();
  const [challenge, universities] = await Promise.all([
    db.challenge.findUnique({
      where: { id: challengeId },
      include: {
        category: { select: { name: true } },
        location: true,
        tags: { include: { tag: { select: { name: true } } } },
      },
    }),
    db.university.findMany({
      where: { isActive: true },
      take: 40,
      include: {
        departments: { select: { name: true } },
        expertise: { select: { name: true } },
        _count: { select: { teams: true } },
      },
    }),
  ]);
  if (!challenge) throw new AiNotFoundError("Challenge not found.");
  if (!universities.length) {
    return [];
  }

  const aiResult = await postToAiService(
    "/api/ai/recommend-universities",
    {
      challenge_id: challenge.id,
      title: challenge.title,
      description: challenge.description,
      category_name: challenge.category.name,
      location_summary: formatLocation(challenge.location),
      tags: challenge.tags.map((t) => t.tag.name),
      universities: universities.map((u) => ({
        id: u.id,
        name: u.name,
        country: u.country,
        region: u.region,
        description: u.description,
        departments: u.departments.map((d) => d.name),
        expertise: u.expertise.map((e) => e.name),
        past_team_count: u._count.teams,
      })),
    },
    universityResponseSchema,
  );

  const saved = await Promise.all(
    aiResult.recommendations.map((rec) => {
      const rationaleParts = [
        rec.match_explanation,
        rec.relevant_expertise.length ? `Relevant expertise: ${rec.relevant_expertise.join(", ")}.` : "",
        rec.missing_capabilities.length ? `Missing capabilities: ${rec.missing_capabilities.join(", ")}.` : "",
      ].filter(Boolean);

      return db.aIUniversityMatch.upsert({
        where: {
          challengeId_universityId_modelName_modelVersion: {
            challengeId: challenge.id,
            universityId: rec.university_id,
            modelName: aiResult.model_name.slice(0, 120),
            modelVersion: aiResult.model_version.slice(0, 80),
          },
        },
        create: {
          challengeId: challenge.id,
          universityId: rec.university_id,
          score: new Prisma.Decimal(rec.score.toFixed(4)),
          modelName: aiResult.model_name.slice(0, 120),
          modelVersion: aiResult.model_version.slice(0, 80),
          rationale: rationaleParts.join(" "),
          reviewState: AIReviewState.PENDING,
        },
        update: {
          score: new Prisma.Decimal(rec.score.toFixed(4)),
          rationale: rationaleParts.join(" "),
        },
        include: {
          university: { select: { id: true, name: true, acronym: true, country: true, region: true } },
        },
      });
    }),
  );

  return saved;
}

export async function getChallengeAiInsights(challengeId: string, userId: string, roles: AppRoleCode[]) {
  await assertCanViewChallenge(challengeId, userId, roles);
  const db = getPrisma();
  const [classifications, duplicateMatches, universityMatches] = await Promise.all([
    db.aIClassification.findMany({
      where: { challengeId },
      orderBy: { createdAt: "desc" },
      take: 3,
      include: { suggestedCategoryRef: { select: { id: true, name: true, slug: true } } },
    }),
    db.aIDuplicateMatch.findMany({
      where: { sourceChallengeId: challengeId },
      orderBy: { similarityScore: "desc" },
      take: 10,
      include: { candidateChallenge: { select: { id: true, title: true, status: true } } },
    }),
    db.aIUniversityMatch.findMany({
      where: { challengeId },
      orderBy: { score: "desc" },
      take: 10,
      include: { university: { select: { id: true, name: true, acronym: true, country: true, region: true } } },
    }),
  ]);

  return { classifications, duplicateMatches, universityMatches };
}

export async function decideClassificationReview(id: string, reviewerId: string, decision: AIReviewState) {
  const existing = await getPrisma().aIClassification.findUnique({ where: { id }, select: { id: true } });
  if (!existing) throw new AiNotFoundError("AI classification record not found.");
  return getPrisma().aIClassification.update({
    where: { id },
    data: { reviewState: decision, decidedById: reviewerId, decidedAt: new Date() },
  });
}

export async function decideDuplicateReview(id: string, reviewerId: string, decision: AIReviewState) {
  const existing = await getPrisma().aIDuplicateMatch.findUnique({ where: { id }, select: { id: true } });
  if (!existing) throw new AiNotFoundError("AI duplicate match record not found.");
  return getPrisma().aIDuplicateMatch.update({
    where: { id },
    data: { reviewState: decision, reviewedById: reviewerId, reviewedAt: new Date() },
  });
}

export async function decideUniversityMatchReview(id: string, reviewerId: string, decision: AIReviewState) {
  const existing = await getPrisma().aIUniversityMatch.findUnique({ where: { id }, select: { id: true } });
  if (!existing) throw new AiNotFoundError("AI university match record not found.");
  return getPrisma().aIUniversityMatch.update({
    where: { id },
    data: { reviewState: decision, reviewedById: reviewerId, reviewedAt: new Date() },
  });
}

const chatResponseSchema = z.object({
  reply: z.string(),
  model_name: z.string(),
  model_version: z.string(),
});

function fallbackPlatformReply(message: string): string {
  const q = message.toLowerCase();
  if (q.includes("otp") || q.includes("verif") || q.includes("register") || q.includes("account")) {
    return "To create an account, open /register, choose your role (Citizen, Student, Faculty Mentor, University Representative, Government Authority, or Industry Partner), and enter the 6-digit OTP sent to your email (valid for 10 minutes). Government Authority accounts also require administrator approval before sign-in.";
  }
  if (q.includes("role") || q.includes("dashboard")) {
    return "ChallengeCommons has 7 role-specific dashboards: Citizen (/dashboard/citizen), Government Authority (/dashboard/government), University (/dashboard/university), Student (/dashboard/student), Faculty Mentor (/dashboard/mentor), Industry Partner (/dashboard/industry), and Platform Admin (/dashboard/admin).";
  }
  if (q.includes("challenge") || q.includes("submit")) {
    return "Citizens submit societal challenges from the Citizen Workspace (Submit Challenge). AI assists with categorization, priority, and duplicate checks, and Government Authorities validate challenges before Universities, Students, Mentors, and Industry Partners collaborate on solutions.";
  }
  return "ChallengeCommons (SIH26043) connects Citizens, Government Authorities, Universities, Students, Faculty Mentors, and Industry Partners to turn societal challenges into tracked solutions. Ask me about registration & email OTP, roles, challenge submission, AI analysis, or project collaboration!";
}

export async function chatWithPlatformAssistant(input: {
  message: string;
  currentPath?: string | undefined;
  userRole?: string | undefined;
  history?: { role: "user" | "assistant"; content: string }[] | undefined;
}): Promise<{ reply: string; modelName: string }> {
  try {
    const res = await postToAiService(
      "/api/ai/chat",
      {
        message: input.message,
        current_path: input.currentPath ?? null,
        user_role: input.userRole ?? null,
        history: input.history ?? [],
      },
      chatResponseSchema,
    );
    return { reply: res.reply, modelName: res.model_name };
  } catch {
    return { reply: fallbackPlatformReply(input.message), modelName: "platform-faq-fallback" };
  }
}
