import { Suspense } from "react";
import BrankassWorkspace from "@/components/workspace/BrankassWorkspace";

export default function AppPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-[#FAF9F5] flex items-center justify-center text-sm text-[#696C64]">
          Loading Brankass workspace…
        </div>
      }
    >
      <BrankassWorkspace />
    </Suspense>
  );
}
