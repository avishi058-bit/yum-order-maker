import table from "@/assets/groups-table.webp";

/** The way to the groups page: a picture of the owner's market table, and the words under it. */
const GroupsCard = () => (
  <div className="mx-auto mt-8 max-w-xl px-4">
    <a
      href="/groups"
      dir="rtl"
      className="group block overflow-hidden rounded-3xl border-2 border-primary/60 bg-card shadow-2xl transition-colors hover:border-primary focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-offset-4 focus-visible:outline-primary"
    >
      <img src={table} alt="" width={900} height={600} loading="lazy" decoding="async" className="h-48 w-full object-cover object-[50%_85%] sm:h-64" />
      <span className="flex flex-wrap items-center justify-between gap-x-3 gap-y-3 px-5 py-4">
        <span className="min-w-0 flex-[1_1_min(100%,13rem)]">
          <span className="block leading-tight" style={{ fontSize: "min(1.5rem, 9vw)", fontFamily: '"Suez One", Heebo, serif' }}>מגיעים בקבוצה או בסיור?</span>
          <span className="mt-1.5 block text-[0.9375rem] text-foreground/80 [text-wrap:balance]">שולחן שוק מוכן, החל&nbsp;מ-20 איש, בתיאום מראש</span>
        </span>
        <span aria-hidden="true" className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-primary text-xl font-bold text-primary-foreground transition-transform duration-200 group-hover:-translate-x-1">←</span>
      </span>
    </a>
  </div>
);

export default GroupsCard;
