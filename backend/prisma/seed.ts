import { disconnectDatabase, getPrisma } from "../src/config/database.js";

const categories = [
  ["Education", "education"],
  ["Environment & Climate", "environment-climate"],
  ["Health & Wellbeing", "health-wellbeing"],
  ["Infrastructure & Housing", "infrastructure-housing"],
  ["Public Safety", "public-safety"],
  ["Transportation & Mobility", "transportation-mobility"],
  ["Water & Sanitation", "water-sanitation"],
  ["Other Community Challenges", "other-community-challenges"],
] as const;

try {
  const prisma = getPrisma();
  for (const [name, slug] of categories) {
    await prisma.challengeCategory.upsert({ where: { slug }, create: { name, slug, isActive: true }, update: {} });
  }
  console.log(`Ensured ${categories.length} baseline challenge categories.`);
} catch {
  console.error("Challenge category seeding failed. Check database connectivity and schema status.");
  process.exitCode = 1;
} finally {
  await disconnectDatabase();
}
