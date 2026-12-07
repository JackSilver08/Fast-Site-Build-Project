import { z } from "zod";

export const ActorSchema = z.enum(["user", "ai_agent", "system"]);

export const AddElementPayloadSchema = z.object({
  component_type: z.string().min(1),
  props: z.record(z.unknown()),
  parent_id: z.string().min(1).optional(),
  slot_name: z.string().min(1).optional(),
  position: z.number().int().min(0).optional(),
});

export const UpdateElementPayloadSchema = z.object({
  element_id: z.string().min(1),
  patch: z.record(z.unknown()),
});

export const MoveElementPayloadSchema = z.object({
  element_id: z.string().min(1),
  new_parent_id: z.string().min(1).optional(),
  slot_name: z.string().min(1).optional(),
  position: z.number().int().min(0),
});

export const DeleteElementPayloadSchema = z.object({
  element_id: z.string().min(1),
});

export const DuplicateElementPayloadSchema = z.object({
  element_id: z.string().min(1),
  target_position: z.number().int().min(0).optional(),
});

export const ReplaceSectionPayloadSchema = z.object({
  section_id: z.string().min(1),
  component_type: z.string().min(1),
  props: z.record(z.unknown()),
});

export const UpdateThemePayloadSchema = z.object({
  theme_patch: z.object({
    primaryColor: z.string().optional(),
    backgroundColor: z.string().optional(),
    textColor: z.string().optional(),
    fontFamily: z.string().optional(),
    borderRadius: z.string().optional(),
  }),
});

export const OperationEnvelopeSchema = z.object({
  operation_id: z.string().uuid(),
  project_id: z.string().uuid(),
  document_id: z.string().uuid(),
  base_version: z.number().int().min(1),
  actor: ActorSchema,
  operation: z.enum([
    "add_element",
    "update_element",
    "move_element",
    "delete_element",
    "duplicate_element",
    "replace_section",
    "update_theme",
  ]),
  payload: z.record(z.unknown()),
});

export type OperationEnvelope = z.infer<typeof OperationEnvelopeSchema>;
