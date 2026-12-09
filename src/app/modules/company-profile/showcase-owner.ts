/**
 * Company Showcase still runs on WiseTech's own brochure (`fixtures.ts`), so only WiseTech's
 * organization family may see it. Delete this check once the page is built from each company's data.
 */
export const SHOWCASE_ROOT_ORG_ID = '9226049e-fb24-4ea4-be9e-b49f137b8a2d'

export const ownsShowcase = (rootOrgId: string | null): boolean => rootOrgId === SHOWCASE_ROOT_ORG_ID
