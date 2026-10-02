-- Identity of the person behind an operator action or passenger-data view
-- (Cloudflare Access email for the admin area). Nullable: legacy rows and
-- token/header actions have no named actor.

ALTER TABLE operator_audit_log ADD COLUMN actor TEXT;
