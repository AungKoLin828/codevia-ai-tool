CREATE TABLE "Skill" (
  "id" TEXT NOT NULL,
  "skillId" TEXT NOT NULL,
  "name" TEXT NOT NULL,
  "description" TEXT,
  "category" TEXT NOT NULL,
  "enabled" BOOLEAN NOT NULL DEFAULT true,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "Skill_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "Skill_skillId_key" ON "Skill"("skillId");
CREATE INDEX "Skill_category_enabled_idx" ON "Skill"("category", "enabled");

CREATE TABLE "SkillVersion" (
  "id" TEXT NOT NULL,
  "skillDbId" TEXT NOT NULL,
  "version" INTEGER NOT NULL,
  "instructions" TEXT NOT NULL,
  "inputSchema" JSONB NOT NULL,
  "outputSchema" JSONB NOT NULL,
  "permissions" JSONB NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "SkillVersion_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "SkillVersion_skillDbId_version_key" ON "SkillVersion"("skillDbId", "version");
CREATE INDEX "SkillVersion_createdAt_idx" ON "SkillVersion"("createdAt");
ALTER TABLE "SkillVersion" ADD CONSTRAINT "SkillVersion_skillDbId_fkey"
  FOREIGN KEY ("skillDbId") REFERENCES "Skill"("id") ON DELETE CASCADE ON UPDATE CASCADE;

CREATE TABLE "SkillPermission" (
  "id" TEXT NOT NULL,
  "skillDbId" TEXT NOT NULL,
  "permission" TEXT NOT NULL,
  "role" TEXT NOT NULL DEFAULT 'USER',
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "SkillPermission_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "SkillPermission_skillDbId_permission_role_key" ON "SkillPermission"("skillDbId", "permission", "role");
CREATE INDEX "SkillPermission_permission_idx" ON "SkillPermission"("permission");
ALTER TABLE "SkillPermission" ADD CONSTRAINT "SkillPermission_skillDbId_fkey"
  FOREIGN KEY ("skillDbId") REFERENCES "Skill"("id") ON DELETE CASCADE ON UPDATE CASCADE;

CREATE TABLE "SkillExecution" (
  "id" TEXT NOT NULL,
  "skillDbId" TEXT NOT NULL,
  "userId" TEXT NOT NULL,
  "status" TEXT NOT NULL,
  "input" JSONB,
  "output" JSONB,
  "error" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "SkillExecution_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "SkillExecution_skillDbId_createdAt_idx" ON "SkillExecution"("skillDbId", "createdAt");
CREATE INDEX "SkillExecution_userId_createdAt_idx" ON "SkillExecution"("userId", "createdAt");
ALTER TABLE "SkillExecution" ADD CONSTRAINT "SkillExecution_skillDbId_fkey"
  FOREIGN KEY ("skillDbId") REFERENCES "Skill"("id") ON DELETE CASCADE ON UPDATE CASCADE;

CREATE TABLE "MCPServer" (
  "id" TEXT NOT NULL,
  "name" TEXT NOT NULL,
  "description" TEXT,
  "endpoint" TEXT,
  "enabled" BOOLEAN NOT NULL DEFAULT true,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "MCPServer_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "MCPServer_name_key" ON "MCPServer"("name");
CREATE INDEX "MCPServer_enabled_idx" ON "MCPServer"("enabled");

CREATE TABLE "MCPTool" (
  "id" TEXT NOT NULL,
  "serverId" TEXT NOT NULL,
  "name" TEXT NOT NULL,
  "description" TEXT,
  "action" TEXT NOT NULL,
  "dangerous" BOOLEAN NOT NULL DEFAULT false,
  "enabled" BOOLEAN NOT NULL DEFAULT true,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "MCPTool_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "MCPTool_serverId_name_key" ON "MCPTool"("serverId", "name");
CREATE INDEX "MCPTool_action_enabled_idx" ON "MCPTool"("action", "enabled");
ALTER TABLE "MCPTool" ADD CONSTRAINT "MCPTool_serverId_fkey"
  FOREIGN KEY ("serverId") REFERENCES "MCPServer"("id") ON DELETE CASCADE ON UPDATE CASCADE;

CREATE TABLE "MCPPermission" (
  "id" TEXT NOT NULL,
  "toolId" TEXT NOT NULL,
  "role" TEXT NOT NULL,
  "allowed" BOOLEAN NOT NULL DEFAULT false,
  "approved" BOOLEAN NOT NULL DEFAULT false,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "MCPPermission_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "MCPPermission_toolId_role_key" ON "MCPPermission"("toolId", "role");
ALTER TABLE "MCPPermission" ADD CONSTRAINT "MCPPermission_toolId_fkey"
  FOREIGN KEY ("toolId") REFERENCES "MCPTool"("id") ON DELETE CASCADE ON UPDATE CASCADE;

CREATE TABLE "MCPExecutionLog" (
  "id" TEXT NOT NULL,
  "serverId" TEXT NOT NULL,
  "toolId" TEXT NOT NULL,
  "userId" TEXT NOT NULL,
  "approved" BOOLEAN NOT NULL DEFAULT false,
  "status" TEXT NOT NULL,
  "input" JSONB,
  "output" JSONB,
  "error" TEXT,
  "startedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "finishedAt" TIMESTAMP(3),
  CONSTRAINT "MCPExecutionLog_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "MCPExecutionLog_serverId_startedAt_idx" ON "MCPExecutionLog"("serverId", "startedAt");
CREATE INDEX "MCPExecutionLog_toolId_startedAt_idx" ON "MCPExecutionLog"("toolId", "startedAt");
CREATE INDEX "MCPExecutionLog_userId_startedAt_idx" ON "MCPExecutionLog"("userId", "startedAt");
ALTER TABLE "MCPExecutionLog" ADD CONSTRAINT "MCPExecutionLog_serverId_fkey"
  FOREIGN KEY ("serverId") REFERENCES "MCPServer"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "MCPExecutionLog" ADD CONSTRAINT "MCPExecutionLog_toolId_fkey"
  FOREIGN KEY ("toolId") REFERENCES "MCPTool"("id") ON DELETE CASCADE ON UPDATE CASCADE;

CREATE TABLE "AgentRun" (
  "id" TEXT NOT NULL,
  "userId" TEXT NOT NULL,
  "projectId" TEXT,
  "role" TEXT NOT NULL,
  "status" TEXT NOT NULL,
  "input" JSONB,
  "output" JSONB,
  "error" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "finishedAt" TIMESTAMP(3),
  CONSTRAINT "AgentRun_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "AgentRun_userId_createdAt_idx" ON "AgentRun"("userId", "createdAt");
CREATE INDEX "AgentRun_projectId_createdAt_idx" ON "AgentRun"("projectId", "createdAt");
CREATE INDEX "AgentRun_role_status_idx" ON "AgentRun"("role", "status");

CREATE TABLE "AgentTask" (
  "id" TEXT NOT NULL,
  "runId" TEXT NOT NULL,
  "sequence" INTEGER NOT NULL,
  "title" TEXT NOT NULL,
  "status" TEXT NOT NULL,
  "input" JSONB,
  "output" JSONB,
  "error" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "AgentTask_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "AgentTask_runId_sequence_key" ON "AgentTask"("runId", "sequence");
CREATE INDEX "AgentTask_status_idx" ON "AgentTask"("status");
ALTER TABLE "AgentTask" ADD CONSTRAINT "AgentTask_runId_fkey"
  FOREIGN KEY ("runId") REFERENCES "AgentRun"("id") ON DELETE CASCADE ON UPDATE CASCADE;

CREATE TABLE "AgentExecution" (
  "id" TEXT NOT NULL,
  "runId" TEXT NOT NULL,
  "agentRole" TEXT NOT NULL,
  "status" TEXT NOT NULL,
  "prompt" TEXT NOT NULL,
  "output" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "AgentExecution_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "AgentExecution_runId_createdAt_idx" ON "AgentExecution"("runId", "createdAt");
ALTER TABLE "AgentExecution" ADD CONSTRAINT "AgentExecution_runId_fkey"
  FOREIGN KEY ("runId") REFERENCES "AgentRun"("id") ON DELETE CASCADE ON UPDATE CASCADE;

CREATE TABLE "UsageRecord" (
  "id" TEXT NOT NULL,
  "userId" TEXT,
  "provider" TEXT NOT NULL,
  "model" TEXT,
  "task" TEXT NOT NULL,
  "inputTokens" INTEGER NOT NULL DEFAULT 0,
  "outputTokens" INTEGER NOT NULL DEFAULT 0,
  "estimatedCost" DECIMAL(18,8),
  "status" TEXT NOT NULL,
  "latencyMs" INTEGER,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "UsageRecord_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "UsageRecord_userId_createdAt_idx" ON "UsageRecord"("userId", "createdAt");
CREATE INDEX "UsageRecord_provider_createdAt_idx" ON "UsageRecord"("provider", "createdAt");
CREATE INDEX "UsageRecord_status_createdAt_idx" ON "UsageRecord"("status", "createdAt");

CREATE TABLE "ProviderHealth" (
  "id" TEXT NOT NULL,
  "provider" TEXT NOT NULL,
  "status" TEXT NOT NULL,
  "latencyMs" INTEGER,
  "error" TEXT,
  "checkedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "ProviderHealth_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "ProviderHealth_provider_checkedAt_idx" ON "ProviderHealth"("provider", "checkedAt");

CREATE TABLE "SystemMetric" (
  "id" TEXT NOT NULL,
  "name" TEXT NOT NULL,
  "value" DOUBLE PRECISION NOT NULL,
  "labels" JSONB,
  "recordedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "SystemMetric_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "SystemMetric_name_recordedAt_idx" ON "SystemMetric"("name", "recordedAt");
