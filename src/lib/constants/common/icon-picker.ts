export enum IconPickerSource {
  SYSTEM = "system",
  LUCIDE = "lucide",
  ICONIFY = "iconify",
}

export const ICON_SOURCE_LABEL: Record<IconPickerSource, string> = {
  [IconPickerSource.SYSTEM]: "System Icon",
  [IconPickerSource.LUCIDE]: "Lucide",
  [IconPickerSource.ICONIFY]: "Iconify",
};

export const ONLINE_ICON_LABEL = "Online Icon";

export const ICONIFY_API_URL = "https://api.iconify.design";

/** Every Lucide tile loads its own icon file, so a short query shows the closest matches only. */
export const LUCIDE_RESULT_LIMIT = 60;

/**
 * The curated system set. Each name is a registry name (`src/ds/lib/icons/registry.ts`) and is
 * saved as `kt:<name>`, so a name the registry cannot resolve would save an icon that never draws.
 */
export const SYSTEM_ICON_GROUPS = [
  {
    label: "Travel",
    icons: [
      { name: "airplane", label: "Flight" },
      { name: "airplane-square", label: "Airport" },
      { name: "car", label: "Car" },
      { name: "car-2", label: "Car Rental" },
      { name: "car-3", label: "Cab" },
      { name: "bus", label: "Bus" },
      { name: "map", label: "Map" },
      { name: "route", label: "Route" },
      { name: "geolocation", label: "Location" },
      { name: "pin", label: "Pin" },
    ],
  },
  {
    label: "Food & Stay",
    icons: [
      { name: "coffee", label: "Coffee" },
      { name: "night-day", label: "Hotel" },
      { name: "home-2", label: "Accommodation" },
      { name: "wifi-home", label: "Stay" },
      { name: "home-1", label: "Home" },
    ],
  },
  {
    label: "Finance",
    icons: [
      { name: "wallet", label: "Wallet" },
      { name: "dollar", label: "Dollar" },
      { name: "credit-cart", label: "Credit Card" },
      { name: "two-credit-cart", label: "Cards" },
      { name: "bill", label: "Bill" },
      { name: "receipt-square", label: "Receipt" },
      { name: "purchase", label: "Purchase" },
      { name: "bank", label: "Bank" },
      { name: "finance-calculator", label: "Calculator" },
    ],
  },
  {
    label: "Office & Tech",
    icons: [
      { name: "laptop", label: "Laptop" },
      { name: "phone", label: "Phone" },
      { name: "devices", label: "Devices" },
      { name: "printer", label: "Printer" },
      { name: "screen", label: "Monitor" },
      { name: "briefcase", label: "Briefcase" },
      { name: "technology", label: "Technology" },
      { name: "electricity", label: "Electricity" },
    ],
  },
  {
    label: "Shopping",
    icons: [
      { name: "shop", label: "Shop" },
      { name: "gift", label: "Gift" },
      { name: "package", label: "Package" },
      { name: "handcart", label: "Cart" },
      { name: "delivery-geolocation", label: "Delivery" },
      { name: "lots-shopping", label: "Shopping" },
    ],
  },
  {
    label: "Health & Education",
    icons: [
      { name: "pill", label: "Medicine" },
      { name: "book", label: "Book" },
      { name: "book-open", label: "Study" },
      { name: "book-square", label: "Education" },
      { name: "educare", label: "Training" },
      { name: "people", label: "Team" },
    ],
  },
];

export const ALL_SYSTEM_ICONS = SYSTEM_ICON_GROUPS.flatMap((group) =>
  group.icons.map((icon) => ({ ...icon, group: group.label })),
);
