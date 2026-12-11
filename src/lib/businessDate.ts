/** Israel wall-clock date, independent of the customer's device time zone. */
export const israelNow = (now: Date): Date =>
  new Date(now.toLocaleString("en-US", { timeZone: "Asia/Jerusalem" }));

export const calendarDate = (date: Date): string =>
  `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;

export const israelBusinessDate = (now: Date): string => {
  const date = israelNow(now);
  if (date.getHours() < 6) date.setDate(date.getDate() - 1);
  return calendarDate(date);
};

/** Convert an Israel wall-clock opening into an absolute timestamp (including DST). */
export const israelOpeningTime = (date: string, hm: string): number => {
  const target = new Date(`${date}T${hm}:00`);
  let instant = target.getTime();
  for (let i = 0; i < 3; i++) {
    instant += target.getTime() - israelNow(new Date(instant)).getTime();
  }
  return instant;
};