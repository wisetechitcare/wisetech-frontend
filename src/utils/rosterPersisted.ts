/**
 * Whether a project's Internal Team is the saved roster rather than a live copy
 * of the execution team.
 *
 * Same rule as `rosterIsPersisted` in wisetech-backend
 * `src/services/employeeProjectMembership.ts`. The two repos cannot share the
 * function, so a change here has to be made there too (and the other way round).
 * A saved-empty roster counts: otherwise deleting the last member brings the
 * whole execution team back.
 */
export function rosterIsPersisted(internalRosterSet: boolean | null | undefined, memberCount: number): boolean {
    return internalRosterSet === true || memberCount > 0;
}
