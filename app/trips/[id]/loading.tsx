/** While a trip page loads. The frame itself arrives with the page. */
export default function TripLoading() {
  return (
    <main aria-busy="true" className="paper-grain flex flex-1 flex-col items-center px-4 py-20">
      <p className="sr-only" role="status">
        Loading trip…
      </p>
      <div
        aria-hidden="true"
        className="flex w-full max-w-3xl animate-pulse flex-col gap-5 motion-reduce:animate-none"
      >
        <div className="h-72 rounded-xl bg-card" />
        <div className="h-11 w-64 rounded-md bg-card" />
        <div className="h-48 rounded-xl bg-card" />
      </div>
    </main>
  );
}
