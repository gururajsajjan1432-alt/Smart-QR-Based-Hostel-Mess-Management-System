import { MealType } from "@prisma/client";

/**
 * Approved 14-day vegetarian hostel menu.
 * Day index 0 is Monday; Week 1 is followed by Week 2, then the cycle repeats.
 */
export const TWO_WEEK_MENU: Array<{ dayIndex: number; mealType: MealType; dishes: string[] }> = [
  { dayIndex: 0, mealType: MealType.BREAKFAST, dishes: ["Idli","Sambar","Coconut Chutney"] },
  { dayIndex: 0, mealType: MealType.LUNCH, dishes: ["Rice","Chapati","Sambar","Beans Palya","Rasam","Curd"] },
  { dayIndex: 0, mealType: MealType.DINNER, dishes: ["Chapati","Vegetable Kurma","Rice"] },
  { dayIndex: 1, mealType: MealType.BREAKFAST, dishes: ["Vegetable Upma","Banana"] },
  { dayIndex: 1, mealType: MealType.LUNCH, dishes: ["Rice","Chapati","Dal Tadka","Cabbage Palya","Rasam"] },
  { dayIndex: 1, mealType: MealType.DINNER, dishes: ["Vegetable Khichdi","Cucumber Raita","Papad"] },
  { dayIndex: 2, mealType: MealType.BREAKFAST, dishes: ["Masala Dosa","Chutney"] },
  { dayIndex: 2, mealType: MealType.LUNCH, dishes: ["Rice","Chapati","Mixed Vegetable Sambar","Beetroot Palya","Curd"] },
  { dayIndex: 2, mealType: MealType.DINNER, dishes: ["Chapati","Chana Masala","Rice"] },
  { dayIndex: 3, mealType: MealType.BREAKFAST, dishes: ["Pongal","Coconut Chutney"] },
  { dayIndex: 3, mealType: MealType.LUNCH, dishes: ["Rice","Chapati","Rasam","Potato Fry","Dal"] },
  { dayIndex: 3, mealType: MealType.DINNER, dishes: ["Vegetable Pulao","Onion Raita"] },
  { dayIndex: 4, mealType: MealType.BREAKFAST, dishes: ["Avalakki (Poha)","Peanuts"] },
  { dayIndex: 4, mealType: MealType.LUNCH, dishes: ["Rice","Chapati","Sambar","Aloo Beans Palya","Buttermilk"] },
  { dayIndex: 4, mealType: MealType.DINNER, dishes: ["Tomato Bath","Cucumber Raita"] },
  { dayIndex: 5, mealType: MealType.BREAKFAST, dishes: ["Set Dosa","Vegetable Sagu"] },
  { dayIndex: 5, mealType: MealType.LUNCH, dishes: ["Rice","Chapati","Dal","Brinjal Palya","Rasam"] },
  { dayIndex: 5, mealType: MealType.DINNER, dishes: ["Vegetable Pulao","Curd","Papad"] },
  { dayIndex: 6, mealType: MealType.BREAKFAST, dishes: ["Poori","Potato Sagu"] },
  { dayIndex: 6, mealType: MealType.LUNCH, dishes: ["Veg Biryani","Chapati","Onion Raita","Sweet"] },
  { dayIndex: 6, mealType: MealType.DINNER, dishes: ["Chapati","Paneer Butter Masala","Rice"] },
  { dayIndex: 7, mealType: MealType.BREAKFAST, dishes: ["Rava Dosa","Chutney"] },
  { dayIndex: 7, mealType: MealType.LUNCH, dishes: ["Rice","Chapati","Drumstick Sambar","Cabbage Palya","Rasam"] },
  { dayIndex: 7, mealType: MealType.DINNER, dishes: ["Chapati","Dal Fry","Vegetable Curry"] },
  { dayIndex: 8, mealType: MealType.BREAKFAST, dishes: ["Semiya Upma","Banana"] },
  { dayIndex: 8, mealType: MealType.LUNCH, dishes: ["Rice","Chapati","Tomato Pappu","Beans Carrot Palya","Curd"] },
  { dayIndex: 8, mealType: MealType.DINNER, dishes: ["Chapati","Aloo Matar Masala","Jeera Rice"] },
  { dayIndex: 9, mealType: MealType.BREAKFAST, dishes: ["Idli","Medu Vada","Sambar"] },
  { dayIndex: 9, mealType: MealType.LUNCH, dishes: ["Rice","Chapati","Vegetable Kootu","Rasam","Cabbage Palya"] },
  { dayIndex: 9, mealType: MealType.DINNER, dishes: ["Chapati","Green Peas Masala","Rice"] },
  { dayIndex: 10, mealType: MealType.BREAKFAST, dishes: ["Vegetable Uttapam","Chutney"] },
  { dayIndex: 10, mealType: MealType.LUNCH, dishes: ["Rice","Chapati","Sambar","Ladies Finger Fry","Buttermilk"] },
  { dayIndex: 10, mealType: MealType.DINNER, dishes: ["Lemon Rice","Dal Tadka","Papad"] },
  { dayIndex: 11, mealType: MealType.BREAKFAST, dishes: ["Aloo Paratha","Curd"] },
  { dayIndex: 11, mealType: MealType.LUNCH, dishes: ["Rice","Chapati","Dal Palak","Potato Fry","Rasam"] },
  { dayIndex: 11, mealType: MealType.DINNER, dishes: ["Chapati","Soyabean Masala","Rice"] },
  { dayIndex: 12, mealType: MealType.BREAKFAST, dishes: ["Vegetable Khichdi","Chutney"] },
  { dayIndex: 12, mealType: MealType.LUNCH, dishes: ["Rice","Chapati","Sambar","Pumpkin Palya","Curd"] },
  { dayIndex: 12, mealType: MealType.DINNER, dishes: ["Masala Dosa","Sambar","Tomato Chutney"] },
  { dayIndex: 13, mealType: MealType.BREAKFAST, dishes: ["Vegetable Poha","Banana"] },
  { dayIndex: 13, mealType: MealType.LUNCH, dishes: ["Bisibele Bath","Chapati","Boondi Raita","Sweet"] },
  { dayIndex: 13, mealType: MealType.DINNER, dishes: ["Chapati","Mixed Vegetable Curry","Rice"] },
];

export const MENU_CYCLE_ANCHOR_DATE = "2026-12-07"; // Monday; dayIndex 0 starts here.
