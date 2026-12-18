BEGIN;

-- =========================================================
-- 1. ADD IDEMPOTENCY KEY & DURATION COLUMNS
-- =========================================================

ALTER TABLE public.workflow_executions
ADD COLUMN IF NOT EXISTS idempotency_key VARCHAR(255);

CREATE UNIQUE INDEX IF NOT EXISTS unique_workflow_execution_idempotency
ON public.workflow_executions(user_id, idempotency_key)
WHERE idempotency_key IS NOT NULL;

ALTER TABLE public.workflow_node_executions
ADD COLUMN IF NOT EXISTS duration_ms INTEGER;

-- =========================================================
-- 2. WORKFLOW EXECUTION LOGS
-- =========================================================

CREATE TABLE public.workflow_execution_logs (
    id UUID NOT NULL DEFAULT gen_random_uuid(),
    execution_id UUID NOT NULL,
    user_id UUID NOT NULL,
    node_id VARCHAR(128),
    node_type VARCHAR(40),
    event_type VARCHAR(50) NOT NULL,
    level VARCHAR(20) NOT NULL DEFAULT 'info',
    message TEXT NOT NULL,
    error_category VARCHAR(50),
    metadata JSONB,
    duration_ms INTEGER,
    created_at TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT workflow_execution_logs_pkey PRIMARY KEY (id),
    CONSTRAINT workflow_execution_logs_level_check
        CHECK (level IN ('info', 'warn', 'error'))
);

CREATE INDEX idx_workflow_execution_logs_execution_created
ON public.workflow_execution_logs(execution_id, created_at);

CREATE INDEX idx_workflow_execution_logs_user_level_created
ON public.workflow_execution_logs(user_id, level, created_at);

ALTER TABLE public.workflow_execution_logs
ADD CONSTRAINT workflow_execution_logs_execution_id_fkey
FOREIGN KEY (execution_id)
REFERENCES public.workflow_executions(id)
ON DELETE CASCADE
ON UPDATE NO ACTION;

ALTER TABLE public.workflow_execution_logs
ADD CONSTRAINT workflow_execution_logs_user_id_fkey
FOREIGN KEY (user_id)
REFERENCES public.users(id)
ON DELETE CASCADE
ON UPDATE NO ACTION;

ALTER TABLE public.workflow_execution_logs ENABLE ROW LEVEL SECURITY;

CREATE POLICY workflow_execution_logs_select_own
ON public.workflow_execution_logs
FOR SELECT
TO authenticated
USING (user_id = public.current_app_user());

CREATE POLICY workflow_execution_logs_insert_own
ON public.workflow_execution_logs
FOR INSERT
TO authenticated
WITH CHECK (user_id = public.current_app_user());

-- =========================================================
-- 3. MODEL USAGE LOGS
-- =========================================================

CREATE TABLE public.model_usage_logs (
    id UUID NOT NULL DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL,
    workspace_id UUID,
    conversation_id UUID,
    execution_id UUID,
    node_id VARCHAR(128),
    provider VARCHAR(40) NOT NULL,
    model VARCHAR(100) NOT NULL,
    prompt_tokens INTEGER NOT NULL DEFAULT 0,
    completion_tokens INTEGER NOT NULL DEFAULT 0,
    total_tokens INTEGER NOT NULL DEFAULT 0,
    duration_ms INTEGER NOT NULL DEFAULT 0,
    status VARCHAR(20) NOT NULL DEFAULT 'success',
    error_category VARCHAR(50),
    created_at TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT model_usage_logs_pkey PRIMARY KEY (id),
    CONSTRAINT model_usage_logs_status_check
        CHECK (status IN ('success', 'error'))
);

CREATE INDEX idx_model_usage_logs_user_created
ON public.model_usage_logs(user_id, created_at);

CREATE INDEX idx_model_usage_logs_execution
ON public.model_usage_logs(execution_id);

ALTER TABLE public.model_usage_logs
ADD CONSTRAINT model_usage_logs_user_id_fkey
FOREIGN KEY (user_id)
REFERENCES public.users(id)
ON DELETE CASCADE
ON UPDATE NO ACTION;

ALTER TABLE public.model_usage_logs
ADD CONSTRAINT model_usage_logs_workspace_id_fkey
FOREIGN KEY (workspace_id)
REFERENCES public.workspaces(id)
ON DELETE SET NULL
ON UPDATE NO ACTION;

ALTER TABLE public.model_usage_logs
ADD CONSTRAINT model_usage_logs_conversation_id_fkey
FOREIGN KEY (conversation_id)
REFERENCES public.conversations(id)
ON DELETE SET NULL
ON UPDATE NO ACTION;

ALTER TABLE public.model_usage_logs
ADD CONSTRAINT model_usage_logs_execution_id_fkey
FOREIGN KEY (execution_id)
REFERENCES public.workflow_executions(id)
ON DELETE SET NULL
ON UPDATE NO ACTION;

ALTER TABLE public.model_usage_logs ENABLE ROW LEVEL SECURITY;

CREATE POLICY model_usage_logs_select_own
ON public.model_usage_logs
FOR SELECT
TO authenticated
USING (user_id = public.current_app_user());

CREATE POLICY model_usage_logs_insert_own
ON public.model_usage_logs
FOR INSERT
TO authenticated
WITH CHECK (user_id = public.current_app_user());

COMMIT;
