/**
 * 음력 생일이 올해 양력 며칠인지 계산합니다.
 * 휴대폰 브라우저에 들어 있는 한국 음력 달력(dangi)을 씁니다.
 */

interface LunarDay {
  /** 1~12, 윤달이면 null (윤달에는 생일을 지내지 않음) */
  month: number | null;
  day: number;
}

function createLunarReader(): ((date: Date) => LunarDay) | null {
  try {
    const format = new Intl.DateTimeFormat("en-u-ca-dangi", {
      month: "numeric",
      day: "numeric",
      timeZone: "UTC",
    });
    if (format.resolvedOptions().calendar !== "dangi") return null;

    return (date) => {
      const parts = format.formatToParts(date);
      const read = (type: string) =>
        parts.find((p) => p.type === type)?.value ?? "";
      const month = read("month");
      return {
        month: /^\d+$/.test(month) ? Number(month) : null,
        day: Number(read("day")),
      };
    };
  } catch {
    return null;
  }
}

/**
 * 양력 한 달 안에 드는 음력 날짜 표. 키는 `음력월-음력일`, 값은 양력 날짜입니다.
 * 음력 달이 29일까지만 있으면 30일 생일은 29일에 넣습니다.
 */
export function lunarDaysInMonth(
  year: number,
  month: number
): ReadonlyMap<string, number> {
  const table = new Map<string, number>();
  const readLunar = createLunarReader();
  if (!readLunar) return table;

  const lastDay = new Date(Date.UTC(year, month, 0)).getUTCDate();
  for (let day = 1; day <= lastDay; day++) {
    const lunar = readLunar(new Date(Date.UTC(year, month - 1, day)));
    if (lunar.month === null) continue;
    table.set(`${lunar.month}-${lunar.day}`, day);
    if (lunar.day === 29) {
      const next = readLunar(new Date(Date.UTC(year, month - 1, day + 1)));
      if (next.day === 1) table.set(`${lunar.month}-30`, day);
    }
  }
  return table;
}
