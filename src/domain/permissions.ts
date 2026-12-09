import type { Opportunity, Person } from './types';

/** The owner of an opportunity can edit or close it, and so can an admin (agreed with the business). */
export function canEdit(o: Pick<Opportunity, 'ownerId'>, me: Person | null): boolean {
  return !!me && (o.ownerId === me.id || !!me.isAdmin);
}

/** True when the user holds any of the roles that count as a CRM admin (names compared without case). */
export function hasAdminRole(roleNames: string[], adminRoles: string[]): boolean {
  const wanted = new Set(adminRoles.map((r) => r.trim().toLowerCase()).filter(Boolean));
  return roleNames.some((r) => wanted.has(r.trim().toLowerCase()));
}

/** The owner of an activity, or an admin, can change or delete it. */
export function canEditActivity(a: { ownerId: string }, me: Person | null): boolean {
  return !!me && (a.ownerId === me.id || !!me.isAdmin);
}
