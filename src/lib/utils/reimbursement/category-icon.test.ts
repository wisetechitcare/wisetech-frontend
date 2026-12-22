import { expect, test } from "vitest";

import { categoryIconOf } from "./category-icon";

test("a category's name gives its default icon", () => {
  expect(categoryIconOf("Aeroplane")).toBe("lucide:plane");
  expect(categoryIconOf("Air Ticket")).toBe("lucide:plane");
  expect(categoryIconOf("Airplane Tickets")).toBe("lucide:plane");
  expect(categoryIconOf("Auto Rickshaw")).toBe("lucide:car-front");
  expect(categoryIconOf("Metro Train")).toBe("lucide:train-front-tunnel");
  expect(categoryIconOf("Local Train")).toBe("lucide:train-front");
  expect(categoryIconOf("Car")).toBe("lucide:car");
  expect(categoryIconOf("Cars")).toBe("lucide:car");
  expect(categoryIconOf("Food")).toBe("lucide:utensils");
  expect(categoryIconOf("Business Lunch")).toBe("lucide:utensils");
  expect(categoryIconOf("Training")).toBe("lucide:book-open");
});

test("a name without a known word gets the receipt", () => {
  expect(categoryIconOf("Cartridge")).toBe("lucide:receipt");
  expect(categoryIconOf("Airtel Recharge")).toBe("lucide:receipt");
  expect(categoryIconOf("Miscellaneous")).toBe("lucide:receipt");
  expect(categoryIconOf()).toBe("lucide:receipt");
});
