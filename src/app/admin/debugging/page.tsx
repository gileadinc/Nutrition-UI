import { Suspense } from "react";
import { DebuggingScreen } from "@/screens/admin/DebuggingScreen";

export default function Page() {
  return (
    <Suspense fallback={null}>
      <DebuggingScreen />
    </Suspense>
  );
}
