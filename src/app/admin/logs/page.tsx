import { Suspense } from "react";
import { LogsScreen } from "@/screens/admin/LogsScreen";

export default function Page() {
  return (
    <Suspense fallback={null}>
      <LogsScreen />
    </Suspense>
  );
}
