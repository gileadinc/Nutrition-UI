import { EditorScreen } from "@/screens/admin/EditorScreen";

export default async function Page({ params }: { params: Promise<{ kind: string; id: string }> }) {
  const { kind, id } = await params;
  return <EditorScreen kind={kind} id={decodeURIComponent(id)} />;
}
