import { CATEGORY_ICON_KEYWORDS, DEFAULT_CATEGORY_ICON } from "@/lib/constants/reimbursement/category-icons";

/** The icon a reimbursement category gets from its name until one is picked for it. */
export const categoryIconOf = (name = ""): string =>
  CATEGORY_ICON_KEYWORDS.find(([pattern]) => pattern.test(name))?.[1] ?? DEFAULT_CATEGORY_ICON;
