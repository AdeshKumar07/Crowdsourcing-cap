import { disconnectDatabase, getPrisma } from "../src/config/database.js";
import { AppRoleCode, UserStatus } from "../src/generated/prisma/enums.js";
import { hashPassword } from "../src/utils/auth.js";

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

const roleDescriptions: Record<AppRoleCode, string> = {
  CITIZEN: "Citizen contributor submitting societal challenges",
  GOVERNMENT_REVIEWER: "Government reviewer validating and prioritizing challenges",
  UNIVERSITY_ADMIN: "University administrator managing academic participation",
  STUDENT: "Student team member building challenge solutions",
  FACULTY_MENTOR: "Faculty mentor guiding student teams",
  INDUSTRY_PARTNER: "Industry partner sponsoring or mentoring solutions",
  PLATFORM_ADMIN: "Platform super administrator with full governance access",
};

try {
  const prisma = getPrisma();
  for (const [name, slug] of categories) {
    await prisma.challengeCategory.upsert({ where: { slug }, create: { name, slug, isActive: true }, update: {} });
  }
  console.log(`Ensured ${categories.length} baseline challenge categories.`);

  for (const code of Object.values(AppRoleCode)) {
    await prisma.role.upsert({
      where: { code },
      create: { code, description: roleDescriptions[code] },
      update: {},
    });
  }
  console.log(`Ensured ${Object.values(AppRoleCode).length} platform roles.`);

  const superAdminEmail = process.env.SUPER_ADMIN_EMAIL?.trim().toLowerCase();
  const superAdminPassword = process.env.SUPER_ADMIN_PASSWORD;
  const superAdminName = process.env.SUPER_ADMIN_NAME?.trim() || "Adesh Kumar Chaudhary";

  if (superAdminEmail && superAdminPassword) {
    const passwordHash = await hashPassword(superAdminPassword);
    const adminRole = await prisma.role.findUniqueOrThrow({ where: { code: AppRoleCode.PLATFORM_ADMIN } });

    const user = await prisma.user.upsert({
      where: { email: superAdminEmail },
      create: {
        email: superAdminEmail,
        passwordHash,
        status: UserStatus.ACTIVE,
        emailVerifiedAt: new Date(),
        profile: { create: { displayName: superAdminName } },
      },
      update: {
        passwordHash,
        status: UserStatus.ACTIVE,
        emailVerifiedAt: new Date(),
        profile: {
          upsert: {
            create: { displayName: superAdminName },
            update: { displayName: superAdminName },
          },
        },
      },
    });

    await prisma.userRole.upsert({
      where: { userId_roleId: { userId: user.id, roleId: adminRole.id } },
      create: { userId: user.id, roleId: adminRole.id },
      update: {},
    });

    console.log(`Ensured Super Admin (${superAdminEmail}) with PLATFORM_ADMIN role.`);
  }
} catch (err) {
  console.error("Database seeding failed:", err instanceof Error ? err.message : "Unknown error");
  process.exitCode = 1;
} finally {
  await disconnectDatabase();
}
