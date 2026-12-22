/** A category with no icon of its own is drawn with this. */
export const DEFAULT_CATEGORY_ICON = "lucide:receipt";

/** The first pattern a category's name matches gives its default icon. More specific words come first. */
export const CATEGORY_ICON_KEYWORDS: [pattern: RegExp, icon: string][] = [
  [/\b(flights?|air(fare|port|line|plane)?s?|aero\w*|planes?)\b/i, "lucide:plane"],
  [/\b(auto|rickshaw)\b/i, "lucide:car-front"],
  [/\b(bike|scooter|two.?wheeler)/i, "lucide:bike"],
  [/\bbus(es)?\b/i, "lucide:bus"],
  [/\b(taxi|cab|uber|ola)\b/i, "lucide:car-taxi-front"],
  [/\b(cars?|vehicles?)\b/i, "lucide:car"],
  [/\b(fuel|petrol|diesel)/i, "lucide:fuel"],
  [/\b(ferry|boat|ship)/i, "lucide:ship"],
  [/\bmetro/i, "lucide:train-front-tunnel"],
  [/\b(trains?|rail(way)?s?)\b/i, "lucide:train-front"],
  [/\b(food|meal|lunch|dinner|breakfast|snack)/i, "lucide:utensils"],
  [/\bgift/i, "lucide:gift"],
  [/\b(mobile|phone)/i, "lucide:smartphone"],
  [/\b(internet|wi.?fi|broadband)/i, "lucide:wifi"],
  [/\b(hotel|stay|lodging|accommodation)/i, "lucide:hotel"],
  [/\b(medical|medicine|health)/i, "lucide:stethoscope"],
  [/\bparking/i, "lucide:square-parking"],
  [/\b(courier|postage|shipping)/i, "lucide:package"],
  [/\b(training|course|book)/i, "lucide:book-open"],
  [/\b(travel|trip|tour)/i, "lucide:luggage"],
];
