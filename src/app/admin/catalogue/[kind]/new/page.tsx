import { EditorScreen } from "@/screens/admin/EditorScreen";

export default async function Page({ params }: { params: Promise<{ kind: string }> }) {
  const { kind } = await params;
  return <EditorScreen kind={kind} id={null} />;
}
