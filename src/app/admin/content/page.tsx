import { AdminContentEditGuide } from "@/components/admin/admin-content-edit-guide";
import { AdminEntityListView } from "@/components/admin/admin-entity-list-view";
import { ENTITY_SCHEMAS } from "@/lib/admin/entity-schemas";
import { getSiteSettings } from "@/lib/collections/site-settings";
import { getTaxonomies } from "@/lib/collections/taxonomies";

export default async function AdminContentLibraryPage() {
  const [settings, taxonomies] = await Promise.all([getSiteSettings(), getTaxonomies()]);
  const labels = settings.adminPageLabels?.content ?? settings.formLabels ?? {};

  return (
    <>
      <AdminContentEditGuide labels={labels} />
      <AdminEntityListView
        labels={labels}
        formLabels={settings.formLabels ?? {}}
        taxonomies={taxonomies}
        schema={ENTITY_SCHEMAS.content_items!}
        title={labels.libraryTitle ?? labels.library}
      />
    </>
  );
}
