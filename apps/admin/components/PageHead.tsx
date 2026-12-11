export function PageHead({ title, children }: { title: string; children?: React.ReactNode }) {
  return (
    <div className="flex items-center gap-3 px-4 pb-3 pt-4">
      <h1 className="text-[19px] font-semibold text-navy-ink">{title}</h1>
      <div className="ml-auto flex items-center gap-2">{children}</div>
    </div>
  );
}
