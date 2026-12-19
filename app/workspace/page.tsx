import { Suspense } from "react";
import {
  WorkspaceSkeleton,
  WorkspaceView,
} from "@/components/workspace/workspace-view";

export default function WorkspacePage() {
  return (
    <Suspense fallback={<WorkspaceSkeleton />}>
      <WorkspaceView />
    </Suspense>
  );
}
