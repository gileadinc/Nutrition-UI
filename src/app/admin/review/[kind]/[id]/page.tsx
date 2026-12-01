import { ReviewItemScreen } from "@/screens/admin/ReviewItemScreen";

export default async function Page({ params }: { params: Promise<{ kind: string; id: string }> }) {
  const { kind, id } = await params;
  return <ReviewItemScreen kind={kind} id={decodeURIComponent(id)} />;
}
