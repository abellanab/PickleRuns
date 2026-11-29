export default function DashboardLoading() {
  return (
    <div className="app-shell app-shell--fluid px-5 md:px-0">
      <div className="contents md:block page-body md:max-w-[1280px]">
        <div className="pt-10 h-12 w-40 bg-bg-surface rounded-md animate-pulse" />
        <div className="mt-8 flex flex-col gap-3 md:grid md:grid-cols-2 lg:grid-cols-[440px_minmax(0,560px)] md:gap-x-6 lg:gap-x-10 xl:gap-x-16 md:items-start">
          <div className="h-28 bg-bg-surface rounded-lg animate-pulse md:col-start-1" />
          <div className="h-28 bg-bg-surface rounded-lg animate-pulse md:col-start-1" />
          <div className="h-28 bg-bg-surface rounded-lg animate-pulse md:col-start-1" />
          <div className="hidden md:block md:col-start-2 md:row-start-1 md:row-span-3 h-[260px] bg-bg-surface rounded-lg animate-pulse" />
        </div>
      </div>
    </div>
  );
}
