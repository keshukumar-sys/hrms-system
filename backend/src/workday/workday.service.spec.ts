import { WorkdayService } from "./workday.service";

describe("WorkdayService weekly-off rows", () => {
  const TODAY = new Date("2026-12-19T00:00:00.000Z");
  let row: any;
  let working: boolean;

  const prisma: any = {
    workDay: {
      findFirst: jest.fn(async ({ where }: any) =>
        row.date.getTime() === where.date.getTime() &&
        row.attendanceStatus === where.attendanceStatus &&
        row.checkInAt === where.checkInAt
          ? row
          : null,
      ),
      findUnique: jest.fn(async () => row),
      findMany: jest.fn(async () => [row]),
      upsert: jest.fn(async () => row),
      update: jest.fn(async ({ data }: any) => (row = { ...row, ...data })),
    },
  };
  const calendar: any = {
    getOrganization: async () => ({ timezone: "Asia/Kolkata" }),
    isWorkingDayForEmployee: async () => ({
      working,
      type: working ? "WORKING_DAY" : "WEEKEND",
    }),
  };
  const service = new WorkdayService(prisma, calendar);

  beforeEach(() => {
    jest.clearAllMocks();
    jest.useFakeTimers().setSystemTime(new Date("2026-12-19T08:50:00.000Z"));
    working = true;
    row = {
      id: "w1",
      date: TODAY,
      attendanceStatus: "WEEKEND",
      dprStatus: "APPROVED",
      checkInAt: null,
    };
  });
  afterEach(() => jest.useRealTimers());

  it("corrects today's saved weekly off when the employee opens today", async () => {
    const result = await service.findForEmployeeDate("e1", new Date());
    expect(result).toMatchObject({
      attendanceStatus: "ABSENT",
      dprStatus: "DRAFT",
    });
  });

  it("corrects it in the history and allows a regularisation request", async () => {
    const [today] = await service.history("e1", TODAY, TODAY);
    expect(today).toMatchObject({
      attendanceStatus: "ABSENT",
      canRegularise: true,
    });
  });

  it("keeps WEEKEND when today really is a day off", async () => {
    working = false;
    const result: any = await service.findForEmployeeDate("e1", new Date());
    expect(result.attendanceStatus).toBe("WEEKEND");
  });

  it("does not rewrite past weekly offs", async () => {
    row.date = new Date("2026-12-12T00:00:00.000Z");
    const [past] = await service.history("e1", row.date, TODAY);
    expect(past.attendanceStatus).toBe("WEEKEND");
    expect(prisma.workDay.update).not.toHaveBeenCalled();
  });
});
