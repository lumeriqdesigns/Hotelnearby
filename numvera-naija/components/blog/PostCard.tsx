import Link from "next/link";
import Image from "next/image";
import { formatDate, readingTimeMinutes, type Post } from "@/lib/blog-utils";

export default function PostCard({ post, priority = false }: { post: Post; priority?: boolean }) {
  return (
    <Link href={`/blog/${post.slug}`} className="card group flex h-full flex-col overflow-hidden transition hover:-translate-y-1">
      <div className="relative aspect-[16/9] bg-gradient-to-br from-brand-900 to-brand-600">
        {post.cover_image_url ? (
          <Image
            src={post.cover_image_url}
            alt={post.cover_image_alt || post.title}
            fill
            priority={priority}
            sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 360px"
            className="object-cover"
          />
        ) : (
          <div className="flex h-full items-end p-4">
            <span className="text-sm font-bold text-white/80">{post.category?.name ?? "Numvera Naija"}</span>
          </div>
        )}
      </div>
      <div className="flex flex-1 flex-col p-5">
        <p className="text-xs font-bold text-brand-600">
          {post.category?.name ? `${post.category.name} · ` : ""}
          {formatDate(post.published_at)}
        </p>
        <h2 className="mt-2 text-lg font-extrabold leading-snug group-hover:text-brand-600">{post.title}</h2>
        {post.excerpt && <p className="mt-2 line-clamp-3 text-sm muted">{post.excerpt}</p>}
        <p className="mt-auto pt-4 text-xs muted">{readingTimeMinutes(post.body)} min read</p>
      </div>
    </Link>
  );
}
