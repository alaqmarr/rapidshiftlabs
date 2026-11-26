import { WorkspaceRouteSkeleton } from "@/components/ui/workspace-primitives";

export default function GlobalLoading() {
  return (
    <div className="min-h-dvh flex flex-col bg-slate-50 dark:bg-zinc-950">
      <WorkspaceRouteSkeleton rows={5} cards={4} />
    </div>
  );
}
