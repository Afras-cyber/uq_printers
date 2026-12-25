import { z } from "zod";

// Messages are keys under admin.staff.errors.
export const STAFF_ROLES = ["staff", "manager", "owner"] as const;

const name = z.string().trim().min(1, "required").max(80, "tooLong");
const role = z.enum(STAFF_ROLES);

export const inviteSchema = z.object({
  name,
  email: z.string().trim().toLowerCase().pipe(z.email("emailInvalid").max(254, "tooLong")),
  role,
});
export type InviteValues = z.input<typeof inviteSchema>;

export const editStaffSchema = z.object({ id: z.uuid(), name, role });
export type EditStaffValues = z.input<typeof editStaffSchema>;

export const staffActiveSchema = z.object({ id: z.uuid(), active: z.boolean() });
export const staffIdSchema = z.object({ id: z.uuid() });
