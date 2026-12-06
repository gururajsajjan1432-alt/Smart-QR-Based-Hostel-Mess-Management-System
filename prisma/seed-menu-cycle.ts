import { MealType, PrismaClient } from "@prisma/client";
import { diffIstDays, toIstDateString } from "../src/lib/time/ist";
import { normalizeDishList } from "../src/services/menu.service";
import { MENU_CYCLE_ANCHOR_DATE, TWO_WEEK_MENU } from "../src/lib/menu/two-week-menu";

/** Seeds only the approved 14-day menu; it does not create demo students or alter other data. */
async function main() {
  const prisma = new PrismaClient();
  try {
    const admin = await prisma.user.findFirst({ where: { role: "ADMIN", isActive: true }, orderBy: { createdAt: "asc" } });
    if (!admin) throw new Error("Create or seed an admin account before running the menu seed.");

    await prisma.$transaction(async (tx) => {
      await tx.menuCycle.deleteMany({});
      for (const entry of TWO_WEEK_MENU) {
        const normalized = normalizeDishList(entry.dishes);
        await tx.menuCycle.create({
          data: {
            cycleLength: 14,
            dayIndex: entry.dayIndex,
            mealType: entry.mealType,
            dishes: normalized.displayDishes,
            normalizedDishes: normalized.normalizedDishes,
            anchorDate: MENU_CYCLE_ANCHOR_DATE,
            updatedById: admin.id,
          },
        });
      }

      // Keep the seven-day template fallback aligned with Week 1.
      for (const entry of TWO_WEEK_MENU.filter((item) => item.dayIndex < 7)) {
        const normalized = normalizeDishList(entry.dishes);
        const dayOfWeek = (entry.dayIndex + 1) % 7; // Monday=1 ... Sunday=0
        await tx.menuTemplate.upsert({
          where: { dayOfWeek_mealType: { dayOfWeek, mealType: entry.mealType } },
          update: { dishes: normalized.displayDishes, normalizedDishes: normalized.normalizedDishes, updatedById: admin.id },
          create: { dayOfWeek, mealType: entry.mealType, dishes: normalized.displayDishes, normalizedDishes: normalized.normalizedDishes, updatedById: admin.id },
        });
      }

      // Replace the demo seed's old one-off lunch override for today with today's approved cycle lunch.
      const today = toIstDateString();
      const offset = diffIstDays(MENU_CYCLE_ANCHOR_DATE, today);
      const todayIndex = ((offset % 14) + 14) % 14;
      const todayLunch = TWO_WEEK_MENU.find((entry) => entry.dayIndex === todayIndex && entry.mealType === MealType.LUNCH);
      if (todayLunch) {
        const normalized = normalizeDishList(todayLunch.dishes);
        await tx.menuItem.upsert({
          where: { mealDate_mealType: { mealDate: today, mealType: MealType.LUNCH } },
          update: { dishes: normalized.displayDishes, normalizedDishes: normalized.normalizedDishes, updatedById: admin.id },
          create: { mealDate: today, mealType: MealType.LUNCH, dishes: normalized.displayDishes, normalizedDishes: normalized.normalizedDishes, updatedById: admin.id },
        });
      }
    });
    console.info("Approved 14-day menu seeded successfully (42 meal entries).");
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((error) => {
  console.error("Menu seed failed:", error);
  process.exitCode = 1;
});
