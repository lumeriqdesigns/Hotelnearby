import { CardSkeleton, ListSkeleton, Skeleton } from '@/components/ui/skeleton';

export default function ProviderWorkspaceLoading() {
  return <div className="space-y-7" aria-label="Loading provider workspace" aria-busy="true">
    <div className="space-y-2"><Skeleton className="h-4 w-32" /><Skeleton className="h-9 w-56" /><Skeleton className="h-4 w-72 max-w-full" /></div>
    <CardSkeleton />
    <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4"><CardSkeleton /><CardSkeleton /><CardSkeleton /><CardSkeleton /></div>
    <div className="rounded-2xl border border-pine/10 bg-white p-5"><ListSkeleton rows={4} /></div>
  </div>;
}
