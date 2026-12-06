import { ApprovalStatus, CancellationStatus, MealType, Role } from "@prisma/client";
import { prisma } from "@/lib/db/prisma";
import { BadRequestError } from "@/lib/errors";
import { addIstDays, diffIstDays, getIstDayOfWeek, toIstDateString } from "@/lib/time/ist";
import { auditLogRepository } from "@/repositories/audit-log.repository";
import { getMealScheduleForDate } from "@/services/lifecycle.service";
import { sendNotification } from "@/services/notification.service";

export const EMERGENCY_MENU_WINDOW_MS = 60 * 60 * 1000; // 60 minutes after menu change

export function normalizeDishName(raw: string): { display: string; normalized: string } {
  const collapsed = raw.trim().replace(/\s+/g, " ");
  const normalized = collapsed.toLowerCase();
  const display = collapsed
    .split(" ")
    .filter(Boolean)
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1).toLowerCase())
    .join(" ");
  return { display, normalized };
}

export function normalizeDishList(dishes: string[]): {
  displayDishes: string[];
  normalizedDishes: string[];
} {
  const seen = new Set<string>();
  const displayDishes: string[] = [];
  const normalizedDishes: string[] = [];

  for (const raw of dishes) {
    const { display, normalized } = normalizeDishName(raw);
    if (!normalized || seen.has(normalized)) continue;
    seen.add(normalized);
    displayDishes.push(display);
    normalizedDishes.push(normalized);
  }

  return { displayDishes, normalizedDishes };
}

export type MenuSource = "DAILY" | "WEEKLY_TEMPLATE" | "CYCLE" | "UNPUBLISHED";

export interface ResolvedMealMenu {
  mealDate: string;
  mealType: MealType;
  source: MenuSource;
  dishes: string[];
  normalizedDishes: string[];
  isPublished: boolean;
  isMealClosed: boolean;
  closedReason: string | null;
  emergencyWindowUntil: Date | null;
}

export function resolveMealMenuFromRecords(input: {
  mealDate: string;
  mealType: MealType;
  dailyItem?: {
    dishes: string[];
    normalizedDishes: string[];
    isMealClosed: boolean;
    closedReason: string | null;
    emergencyWindowUntil: Date | null;
  } | null;
  weeklyTemplate?: { dishes: string[]; normalizedDishes: string[] } | null;
  cycleEntries: Array<{
    cycleLength: number;
    dayIndex: number;
    anchorDate: string;
    dishes: string[];
    normalizedDishes: string[];
  }>;
}): ResolvedMealMenu {
  if (input.dailyItem) {
    return {
      mealDate: input.mealDate,
      mealType: input.mealType,
      source: "DAILY",
      dishes: input.dailyItem.dishes,
      normalizedDishes: input.dailyItem.normalizedDishes,
      isPublished: input.dailyItem.dishes.length > 0,
      isMealClosed: input.dailyItem.isMealClosed,
      closedReason: input.dailyItem.closedReason,
      emergencyWindowUntil: input.dailyItem.emergencyWindowUntil,
    };
  }

  if (input.cycleEntries.length > 0) {
    const first = input.cycleEntries[0]!;
    const offset = diffIstDays(first.anchorDate, input.mealDate);
    const len = first.cycleLength;
    const dayIndex = ((offset % len) + len) % len;
    const matched = input.cycleEntries.find((c) => c.dayIndex === dayIndex);
    if (matched && matched.dishes.length > 0) {
      return {
        mealDate: input.mealDate,
        mealType: input.mealType,
        source: "CYCLE",
        dishes: matched.dishes,
        normalizedDishes: matched.normalizedDishes,
        isPublished: true,
        isMealClosed: false,
        closedReason: null,
        emergencyWindowUntil: null,
      };
    }
  }

  if (input.weeklyTemplate && input.weeklyTemplate.dishes.length > 0) {
    return {
      mealDate: input.mealDate,
      mealType: input.mealType,
      source: "WEEKLY_TEMPLATE",
      dishes: input.weeklyTemplate.dishes,
      normalizedDishes: input.weeklyTemplate.normalizedDishes,
      isPublished: true,
      isMealClosed: false,
      closedReason: null,
      emergencyWindowUntil: null,
    };
  }



  return {
    mealDate: input.mealDate,
    mealType: input.mealType,
    source: "UNPUBLISHED",
    dishes: [],
    normalizedDishes: [],
    isPublished: false,
    isMealClosed: false,
    closedReason: null,
    emergencyWindowUntil: null,
  };
}

export async function getResolvedMenuForRange(startDate: string, daysCount: number) {
  const clampedDays = Math.min(Math.max(daysCount, 1), 31);
  const dates: string[] = [];
  for (let i = 0; i < clampedDays; i++) {
    dates.push(addIstDays(startDate, i));
  }

  const endDate = dates[dates.length - 1]!;
  const [dailyItems, templates, cycleEntries] = await Promise.all([
    prisma.menuItem.findMany({
      where: { mealDate: { gte: startDate, lte: endDate } },
    }),
    prisma.menuTemplate.findMany(),
    prisma.menuCycle.findMany(),
  ]);

  const dailyMap = new Map(dailyItems.map((item) => [`${item.mealDate}:${item.mealType}`, item]));
  const templateMap = new Map(templates.map((t) => [`${t.dayOfWeek}:${t.mealType}`, t]));

  const days = dates.map((mealDate) => {
    const dayOfWeek = getIstDayOfWeek(mealDate);
    const meals = [MealType.BREAKFAST, MealType.LUNCH, MealType.DINNER].map((mealType) => {
      const dailyItem = dailyMap.get(`${mealDate}:${mealType}`) ?? null;
      const weeklyTemplate = templateMap.get(`${dayOfWeek}:${mealType}`) ?? null;
      const cycleForMeal = cycleEntries.filter((c) => c.mealType === mealType);

      return resolveMealMenuFromRecords({
        mealDate,
        mealType,
        dailyItem,
        weeklyTemplate,
        cycleEntries: cycleForMeal,
      });
    });

    return { mealDate, dayOfWeek, meals };
  });

  return { startDate, endDate, days };
}

export async function upsertDailyMenu(input: {
  adminUserId: string;
  mealDate: string;
  mealType: MealType;
  dishes: string[];
  ipAddress: string;
  now?: Date;
}) {
  const now = input.now ?? new Date();
  const { displayDishes, normalizedDishes } = normalizeDishList(input.dishes);
  if (displayDishes.length === 0) {
    throw new BadRequestError("At least one veg dish name is required.");
  }

  const [existing, alreadyCancelledCount, schedule] = await Promise.all([
    prisma.menuItem.findUnique({
      where: { mealDate_mealType: { mealDate: input.mealDate, mealType: input.mealType } },
    }),
    prisma.cancellation.count({
      where: {
        mealDate: input.mealDate,
        mealType: input.mealType,
        status: CancellationStatus.CANCELLED,
      },
    }),
    getMealScheduleForDate(input.mealDate, input.mealType),
  ]);

  // If cancellations already exist (or past cut-off), open an emergency cancel/un-cancel window
  // capped at the meal window start time. Menu changes never affect already-issued QRs.
  const emergencyUntil =
    alreadyCancelledCount > 0 || now.getTime() >= schedule.cutoffUtc.getTime()
      ? new Date(
          Math.min(now.getTime() + EMERGENCY_MENU_WINDOW_MS, schedule.windowStartUtc.getTime())
        )
      : null;

  const updated = await prisma.$transaction(async (tx) => {
    const saved = await tx.menuItem.upsert({
      where: { mealDate_mealType: { mealDate: input.mealDate, mealType: input.mealType } },
      update: {
        dishes: displayDishes,
        normalizedDishes,
        updatedById: input.adminUserId,
        ...(emergencyUntil && emergencyUntil.getTime() > now.getTime()
          ? { emergencyWindowUntil: emergencyUntil }
          : {}),
      },
      create: {
        mealDate: input.mealDate,
        mealType: input.mealType,
        dishes: displayDishes,
        normalizedDishes,
        updatedById: input.adminUserId,
        ...(emergencyUntil && emergencyUntil.getTime() > now.getTime()
          ? { emergencyWindowUntil: emergencyUntil }
          : {}),
      },
    });

    await tx.menuHistory.create({
      data: {
        sourceType: "DAILY",
        targetKey: input.mealDate,
        mealType: input.mealType,
        beforeJson: existing ? { dishes: existing.dishes } : undefined,
        afterJson: { dishes: saved.dishes },
        changedById: input.adminUserId,
      },
    });

    await auditLogRepository.insert(
      {
        actorId: input.adminUserId,
        actorRole: Role.ADMIN,
        action: "MENU_DAILY_UPDATED",
        targetType: "MenuItem",
        targetId: saved.id,
        beforeJson: existing ? { dishes: existing.dishes } : null,
        afterJson: {
          mealDate: saved.mealDate,
          mealType: saved.mealType,
          dishes: saved.dishes,
          alreadyCancelledCount,
        },
        ipAddress: input.ipAddress,
      },
      tx
    );

    return saved;
  });

  if (alreadyCancelledCount > 0 && input.mealDate >= toIstDateString(now)) {
    const approvedStudents = await prisma.studentProfile.findMany({
      where: { approvalStatus: ApprovalStatus.APPROVED },
      select: { userId: true },
    });
    if (approvedStudents.length > 0) {
      await Promise.all(
        approvedStudents.map((s) =>
          sendNotification({
            userId: s.userId,
            title: `Menu Updated: ${input.mealDate} ${input.mealType}`,
            body: `Updated veg menu: ${displayDishes.join(", ")}. A temporary window is open to cancel or un-cancel.`,
            sendEmail: false,
          })
        )
      );
    }
  }

  return {
    menuItem: updated,
    alreadyCancelledCount,
    warning:
      alreadyCancelledCount > 0
        ? `${alreadyCancelledCount} student(s) had already cancelled this meal. Students have been notified with a short cancel/un-cancel window.`
        : null,
  };
}

export async function upsertWeeklyTemplate(input: {
  adminUserId: string;
  dayOfWeek: number;
  mealType: MealType;
  dishes: string[];
  ipAddress: string;
}) {
  if (input.dayOfWeek < 0 || input.dayOfWeek > 6) {
    throw new BadRequestError("dayOfWeek must be between 0 (Sunday) and 6 (Saturday).");
  }
  const { displayDishes, normalizedDishes } = normalizeDishList(input.dishes);
  if (displayDishes.length === 0) {
    throw new BadRequestError("At least one veg dish name is required.");
  }

  return prisma.$transaction(async (tx) => {
    const existing = await tx.menuTemplate.findUnique({
      where: { dayOfWeek_mealType: { dayOfWeek: input.dayOfWeek, mealType: input.mealType } },
    });

    const saved = await tx.menuTemplate.upsert({
      where: { dayOfWeek_mealType: { dayOfWeek: input.dayOfWeek, mealType: input.mealType } },
      update: {
        dishes: displayDishes,
        normalizedDishes,
        updatedById: input.adminUserId,
      },
      create: {
        dayOfWeek: input.dayOfWeek,
        mealType: input.mealType,
        dishes: displayDishes,
        normalizedDishes,
        updatedById: input.adminUserId,
      },
    });

    await tx.menuHistory.create({
      data: {
        sourceType: "WEEKLY_TEMPLATE",
        targetKey: String(input.dayOfWeek),
        mealType: input.mealType,
        beforeJson: existing ? { dishes: existing.dishes } : undefined,
        afterJson: { dishes: saved.dishes },
        changedById: input.adminUserId,
      },
    });

    await auditLogRepository.insert(
      {
        actorId: input.adminUserId,
        actorRole: Role.ADMIN,
        action: "MENU_TEMPLATE_UPDATED",
        targetType: "MenuTemplate",
        targetId: saved.id,
        afterJson: { dayOfWeek: saved.dayOfWeek, mealType: saved.mealType, dishes: saved.dishes },
        ipAddress: input.ipAddress,
      },
      tx
    );

    return saved;
  });
}

export async function upsertMenuCycle(input: {
  adminUserId: string;
  cycleLength: number;
  anchorDate: string;
  entries: Array<{ dayIndex: number; mealType: MealType; dishes: string[] }>;
  ipAddress: string;
}) {
  if (input.cycleLength < 2 || input.cycleLength > 30) {
    throw new BadRequestError("Cycle length must be between 2 and 30 days.");
  }

  return prisma.$transaction(async (tx) => {
    await tx.menuCycle.deleteMany({});
    const created = [];

    for (const entry of input.entries) {
      if (entry.dayIndex < 0 || entry.dayIndex >= input.cycleLength) {
        throw new BadRequestError(`dayIndex ${entry.dayIndex} out of range for cycle length.`);
      }
      const { displayDishes, normalizedDishes } = normalizeDishList(entry.dishes);
      if (displayDishes.length === 0) continue;

      const row = await tx.menuCycle.create({
        data: {
          cycleLength: input.cycleLength,
          dayIndex: entry.dayIndex,
          mealType: entry.mealType,
          dishes: displayDishes,
          normalizedDishes,
          anchorDate: input.anchorDate,
          updatedById: input.adminUserId,
        },
      });
      created.push(row);
    }

    await auditLogRepository.insert(
      {
        actorId: input.adminUserId,
        actorRole: Role.ADMIN,
        action: "MENU_CYCLE_UPDATED",
        targetType: "MenuCycle",
        targetId: input.anchorDate,
        afterJson: { cycleLength: input.cycleLength, entryCount: created.length },
        ipAddress: input.ipAddress,
      },
      tx
    );

    return created;
  });
}

export async function listMenuHistory(limit = 50) {
  return prisma.menuHistory.findMany({
    orderBy: { changedAt: "desc" },
    take: limit,
  });
}
