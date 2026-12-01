export default function AdminTreeLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="relative -m-6 flex h-[calc(100vh-0px)] min-h-0 flex-col overflow-hidden">{children}</div>
  );
}