import { supabase } from "@/integrations/supabase/client";

export type ActionType =
  | "payment_approved"
  | "payment_rejected"
  | "user_viewed"
  | "exam_created"
  | "exam_updated"
  | "exam_deleted"
  | "department_created"
  | "department_updated"
  | "course_created"
  | "course_updated"
  | "question_created"
  | "question_updated"
  | "question_deleted"
  | "question_imported"
  | "settings_updated"
  | "password_changed"
  | "moderator_created"
  | "moderator_updated"
  | "moderator_deleted"
  | "moderator_password_reset";

export type EntityType =
  | "payment"
  | "user"
  | "exam"
  | "department"
  | "course"
  | "question"
  | "settings"
  | "moderator";
interface LogParams {
  actionType: ActionType;
  entityType: EntityType;
  entityId?: string;
  description: string;
  metadata?: Record<string, unknown>;
}

export async function logAdminAction({ actionType, entityType, entityId, description, metadata }: LogParams) {
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return;

  await supabase.from("admin_activity_logs" as any).insert({
    admin_user_id: user.id,
    action_type: actionType,
    entity_type: entityType,
    entity_id: entityId ?? null,
    description,
    metadata: metadata ?? {},
  } as any);
}
