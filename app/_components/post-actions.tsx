import { deletePostAction } from "@/app/_actions/posts-actions";
import { ConfirmAction } from "@/app/_components/confirm-action";
import { ReportButton } from "@/app/_components/report-button";
import type { Post } from "@/lib/posts";

/** Delete for a post's author; Report for everyone else. */
export function PostActions({ post, leaveTo }: { post: Post; leaveTo: "/" | null }) {
  const what = post.photos.length > 0 ? "postcard" : "note";
  return post.is_own ? (
    <ConfirmAction
      action={deletePostAction.bind(null, post.id, leaveTo)}
      trigger="Delete"
      triggerAriaLabel={`Delete your ${what}`}
      triggerClassName="h-11 shrink-0 rounded-md px-3 text-sm text-secondary hover:bg-card hover:text-error"
      title={`Delete this ${what}?`}
      body="It disappears for everyone. This can't be undone."
      confirmLabel={`Delete ${what}`}
      pendingLabel="Deleting…"
      cancelLabel="Keep it"
    />
  ) : (
    <ReportButton
      target="trip_post"
      id={post.id}
      what={what}
      authorName={post.author_display_name}
      reported={post.reported_by_me}
    />
  );
}
