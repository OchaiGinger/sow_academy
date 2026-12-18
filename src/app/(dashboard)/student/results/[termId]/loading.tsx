// app/(dashboard)/student/results/[termId]/loading.tsx
// Shown while result data is being fetched (e.g. database under load).
// Requires no database access itself.

export default function ResultLoading() {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-bg-base p-6 text-center">
      <div className="max-w-sm space-y-5">
        <div className="w-16 h-16 rounded-full border-4 border-primary/20 border-t-primary animate-spin flex items-center justify-center mx-auto mb-2">
          <span className="text-[10px] font-black text-primary">⏳</span>
        </div>
        <h2 className="text-xl font-black text-text-primary">
          Many students are checking results right now
        </h2>
        <p className="text-text-secondary leading-relaxed">
          Our result servers are busy. Please wait and try again in about
          <span className="font-mono font-bold text-primary">2 minutes</span>.
        </p>
        <p className="text-xs text-text-tertiary mt-4">
          You do not need to log in again — just check back shortly.
        </p>
      </div>
    </div>
  );
}
