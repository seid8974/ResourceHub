CREATE TABLE "member_preference" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "data" JSONB NOT NULL DEFAULT '{}'::jsonb,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "member_preference_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "member_preference_userId_key" ON "member_preference"("userId");

ALTER TABLE "member_preference"
ADD CONSTRAINT "member_preference_userId_fkey"
FOREIGN KEY ("userId") REFERENCES "user"("id") ON DELETE CASCADE ON UPDATE CASCADE;
