-- The assignment Approval Condition filter is no longer used: each flow's step modes (AND/OR)
-- are matched to the employee's approval condition. The column is kept for existing data.
COMMENT ON COLUMN "approval_flow_assignments"."approval_conditions" IS 'DEPRECATED: ignored when matching; the flow step modes decide AND/OR.';
