"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { deletePost } from "@/app/admin/actions";

export default function DeletePostButton({ id, title }: { id: string; title: string }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  return (
    <button
      type="button"
      disabled={busy}
      className="font-bold text-red-600 disabled:opacity-50"
      onClick={async () => {
        if (!window.confirm(`Delete "${title}"? This cannot be undone.`)) return;
        setBusy(true);
        const res = await deletePost(id);
        setBusy(false);
        if (!res.ok) window.alert(res.error);
        else router.refresh();
      }}
    >
      {busy ? "Deleting…" : "Delete"}
    </button>
  );
}
