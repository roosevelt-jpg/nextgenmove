import { AdminCmsAiEditor } from "@/components/admin/admin-cms-ai-editor";
import { getSiteSettings } from "@/lib/collections/site-settings";

export default async function AdminContentAiEditorPage() {
  const settings = await getSiteSettings();
  const labels = settings.adminPageLabels?.content ?? settings.formLabels ?? {};

  return <AdminCmsAiEditor labels={labels} />;
}
