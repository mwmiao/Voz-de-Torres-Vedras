export default function Loading() {
  return (
    <div role="status" className="mx-auto max-w-shell px-4 py-12 text-muted">
      <span aria-hidden="true" className="mb-3 flex h-3 items-center gap-1.5">
        {[0, 1, 2].map((i) => (
          <span key={i} className="size-2.5 bg-record motion-safe:animate-pulse" style={{ animationDelay: `${i * 200}ms` }} />
        ))}
      </span>
      A carregar os dados...
    </div>
  );
}
