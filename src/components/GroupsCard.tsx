import table from "@/assets/groups-table.webp";

/** The way to the groups page: a picture of the owner's market table, and the words under it. */
const GroupsCard = () => (
  <div className="mx-auto mt-8 max-w-md px-[32px]">
    <a
      href="/groups"
      dir="rtl"
      className="group block overflow-hidden rounded-3xl border-2 border-primary/60 bg-card shadow-2xl transition-colors hover:border-primary focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-offset-4 focus-visible:outline-primary"
    >
      <img src={table} alt="" width={900} height={600} loading="lazy" decoding="async" className="h-32 w-full object-cover object-[50%_88%] sm:h-40" />
      <span className="flex flex-wrap items-center justify-between gap-x-3 gap-y-3 px-[16px] py-3">
        <span className="min-w-0 flex-[1_1_min(100%,11rem)]">
          <span className="block leading-tight" style={{ fontSize: "min(1.25rem, 7vw)", fontFamily: '"Suez One", Heebo, serif' }}>מגיעים בקבוצה או בסיור?</span>
          <span className="mt-1 block text-sm text-foreground/80 [text-wrap:balance]">שולחן שוק מוכן, החל&nbsp;מ-20 איש, בתיאום מראש</span>
        </span>
        <span aria-hidden="true" className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-primary text-lg font-bold text-primary-foreground transition-transform duration-200 group-hover:-translate-x-1">←</span>
      </span>
    </a>
  </div>
);

export default GroupsCard;
