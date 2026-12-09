export const dynamic = "force-dynamic";

import MediaLibrary from "@/components/admin/MediaLibrary";

export default function MediaPage() {
  return (
    <div>
      <h1 className="text-3xl font-extrabold">Media</h1>
      <p className="mt-2 text-sm muted">Images are resized to 1600px wide and converted to WebP when you upload.</p>
      <div className="mt-6"><MediaLibrary /></div>
    </div>
  );
}
