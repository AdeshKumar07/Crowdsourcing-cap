CREATE TABLE "EmailVerificationOtp" (
    "id" UUID NOT NULL,
    "userId" UUID NOT NULL,
    "email" VARCHAR(320) NOT NULL,
    "otpHash" VARCHAR(128) NOT NULL,
    "attempts" INTEGER NOT NULL DEFAULT 0,
    "expiresAt" TIMESTAMPTZ(6) NOT NULL,
    "consumedAt" TIMESTAMPTZ(6),
    "createdAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "EmailVerificationOtp_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "EmailVerificationOtp_userId_createdAt_idx" ON "EmailVerificationOtp"("userId", "createdAt");
CREATE INDEX "EmailVerificationOtp_email_createdAt_idx" ON "EmailVerificationOtp"("email", "createdAt");

ALTER TABLE "EmailVerificationOtp"
ADD CONSTRAINT "EmailVerificationOtp_userId_fkey"
FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Preserve existing pre-OTP accounts so QA and demo logins continue working
UPDATE "User" SET "emailVerifiedAt" = COALESCE("emailVerifiedAt", NOW()) WHERE "emailVerifiedAt" IS NULL;
