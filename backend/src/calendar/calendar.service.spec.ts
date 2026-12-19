import { CalendarService } from "./calendar.service";

describe("CalendarService business rules", () => {
  const prisma: any = {
    organization: { findFirst: jest.fn() },
    holiday: { findFirst: jest.fn(), findMany: jest.fn() },
    employee: { findUnique: jest.fn() },
    department: { findFirst: jest.fn() },
  };
  const service = new CalendarService(prisma);

  beforeEach(() => {
    jest.clearAllMocks();
    prisma.organization.findFirst.mockResolvedValue({
      id: "org-1",
      timezone: "Asia/Kolkata",
      officeStartMinutes: 570,
      officeEndMinutes: 1140,
      lunchStartMinutes: 810,
      lunchEndMinutes: 840,
      lateGraceMinutes: 0,
      attendanceCallStartMinutes: 555,
      attendanceCallEndMinutes: 570,
      attendanceAbsenceCutoffMinutes: 720,
      dprSlaMinutes: 1320,
      dprReminder1Minutes: 1080,
      dprReminder2Minutes: 1200,
      saturdayWorkPattern: "FIRST_THIRD_WORKING",
    });
    prisma.holiday.findFirst.mockResolvedValue(null);
  });

  it("marks first and third Saturdays working and second/fourth off", async () => {
    const first = await service.isWorkingDay(
      new Date("2026-08-01T00:00:00.000Z"),
    );
    const second = await service.isWorkingDay(
      new Date("2026-08-08T00:00:00.000Z"),
    );
    expect(first.working).toBe(true);
    expect(second.working).toBe(false);
  });

  it("lets company holidays override the weekly working pattern", async () => {
    prisma.holiday.findFirst.mockResolvedValue({
      id: "holiday-1",
      name: "Holiday",
    });
    const result = await service.isWorkingDay(
      new Date("2026-08-03T00:00:00.000Z"),
    );
    expect(result.working).toBe(false);
    expect(result.type).toBe("HOLIDAY");
  });

  describe("namandarshan.com email rule", () => {
    const asEmployee = (email: string, departmentName?: string) => {
      prisma.employee.findUnique.mockResolvedValue({
        departmentId: departmentName ? "dep-1" : null,
        user: { email },
      });
      prisma.department.findFirst.mockResolvedValue(
        departmentName
          ? {
              id: "dep-1",
              name: departmentName,
              policy: {
                mondayWorking: true,
                tuesdayWorking: true,
                wednesdayWorking: true,
                thursdayWorking: true,
                fridayWorking: true,
                sundayWorking: true,
                saturdayWorkPattern: "ALL_SATURDAYS_OFF",
              },
            }
          : null,
      );
    };
    const workingOn = async (day: string) =>
      (
        await service.isWorkingDayForEmployee(
          "emp-1",
          new Date(`${day}T00:00:00.000Z`),
        )
      ).working;

    it.each([undefined, "Webisdom", "Dentedge", "Namandarshan"])(
      "works Monday to Saturday with Sunday off (department: %s)",
      async (department) => {
        asEmployee("Someone@NamanDarshan.com", department);
        // Monday 21 to Sunday 27 December 2026 (26th = 4th Saturday).
        for (let d = 21; d <= 26; d++) {
          expect(await workingOn(`2026-12-${d}`)).toBe(true);
        }
        expect(await workingOn("2026-12-27")).toBe(false);
        for (const saturday of ["02", "09", "16", "23", "30"]) {
          expect(await workingOn(`2027-01-${saturday}`)).toBe(true);
        }
      },
    );

    it("starts on 19 December 2026 and leaves earlier dates alone", async () => {
      asEmployee("someone@namandarshan.com", "Dentedge"); // Saturdays off
      expect(await workingOn("2026-12-05")).toBe(false);
      expect(await workingOn("2026-12-12")).toBe(false);
      expect(await workingOn("2026-12-19")).toBe(true);

      asEmployee("someone@namandarshan.com", "Webisdom"); // 1st/3rd/5th
      expect(await workingOn("2026-12-05")).toBe(true);
      expect(await workingOn("2026-12-12")).toBe(false);
    });

    it("gives the same result in the monthly summary", async () => {
      prisma.holiday.findMany.mockResolvedValue([]);
      asEmployee("someone@namandarshan.com", "Webisdom");
      const january = await service.workingDaySummaryForEmployee(
        "emp-1",
        1,
        2027,
      );
      expect(january.workingDays).toBe(26); // 31 days less 5 Sundays
      const december = await service.workingDaySummaryForEmployee(
        "emp-1",
        12,
        2026,
      );
      // The mocked department works Sundays, so before the start date only the
      // 2nd Saturday is off; after it, Sundays 20 and 27 are off: 31 - 3.
      expect(december.workingDays).toBe(28);
    });

    it("still honours company holidays on a Saturday", async () => {
      asEmployee("someone@namandarshan.com", "Webisdom");
      prisma.holiday.findFirst.mockResolvedValue({ id: "h", name: "Holiday" });
      expect(await workingOn("2026-12-26")).toBe(false);
    });

    it.each(["someone@webisdom.com", "someone@notnamandarshan.com"])(
      "does not change other domains (%s)",
      async (email) => {
        asEmployee(email, "Webisdom");
        expect(await workingOn("2026-12-19")).toBe(true);
        expect(await workingOn("2026-12-26")).toBe(false);
      },
    );
  });
});
