-- CreateTable
CREATE TABLE "GlobalSettings" (
    "id" TEXT NOT NULL,
    "defaultProvider" "AIProviderType" NOT NULL DEFAULT 'OPENROUTER',
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "updatedByUserId" TEXT,

    CONSTRAINT "GlobalSettings_pkey" PRIMARY KEY ("id")
);

