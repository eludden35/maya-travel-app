import Link from "next/link";

import { addCommentAction, removeCommentAction } from "@/app/_actions/comments-actions";
import { ConfirmAction } from "@/app/_components/confirm-action";
import { PostTime } from "@/app/_components/post-time";
import { ReportButton } from "@/app/_components/report-button";
import { CommentForm } from "@/app/posts/[id]/comment-form";
import { Avatar } from "@/components/jettison/avatar";
import { listComments, type Comment } from "@/lib/comments";
import { DataAccessError } from "@/lib/errors";

export async function Comments({ postId, open }: { postId: string; open: boolean }) {
  let comments: Comment[] | null = null;
  try {
    comments = await listComments(postId);
  } catch (error) {
    if (!(error instanceof DataAccessError)) throw error;
    console.error(error);
  }
  return (
    <section
      id="comments"
      aria-labelledby="comments-title"
      className="flex scroll-mt-20 flex-col gap-5 rounded-xl border border-hairline bg-paper p-4 sm:p-5"
    >
      <h2 id="comments-title" className="text-sm font-medium text-ink">
        Comments{comments && comments.length > 0 ? ` (${comments.length})` : ""}
      </h2>
      {comments === null ? (
        <p className="text-sm text-secondary">They didn&apos;t load. Refresh the page to try again.</p>
      ) : comments.length === 0 ? (
        <p className="text-sm text-secondary">{open ? "No comments yet. Say something." : "No comments."}</p>
      ) : (
        <ol className="flex flex-col gap-5">
          {comments.map((comment) => (
            <li key={comment.id} className="flex items-start gap-3">
              <Avatar
                id={comment.author_id}
                name={comment.author_display_name}
                src={comment.author_avatar_url}
                size="sm"
              />
              <div className="min-w-0 flex-1">
                <p className="flex flex-wrap items-baseline gap-x-2">
                  <Link href={`/profile/${comment.author_handle}`} className="text-sm font-medium text-ink hover:text-ember-deep">
                    {comment.author_display_name}
                  </Link>
                  <span className="text-xs text-secondary">
                    <PostTime createdAt={comment.created_at} />
                  </span>
                </p>
                {comment.taken_down || comment.under_review ? (
                  <p className="text-xs text-error">
                    {comment.taken_down
                      ? "Taken down after a report. Only you can see it."
                      : "Under review after reports. Only you can see it."}
                  </p>
                ) : null}
                <p className="mt-0.5 leading-relaxed whitespace-pre-line wrap-anywhere text-body">{comment.body}</p>
                <div className="-ml-3 flex">
                  {comment.can_delete ? (
                    <ConfirmAction
                      action={removeCommentAction.bind(null, postId, comment.id)}
                      trigger="Delete"
                      triggerAriaLabel={comment.is_own ? "Delete your comment" : `Delete ${comment.author_display_name}'s comment`}
                      triggerClassName="h-11 rounded-md px-3 text-xs text-secondary hover:bg-card hover:text-error"
                      title="Delete this comment?"
                      body="It disappears for everyone. This can't be undone."
                      confirmLabel="Delete comment"
                      pendingLabel="Deleting…"
                      cancelLabel="Keep it"
                    />
                  ) : null}
                  {comment.is_own ? null : (
                    <ReportButton
                      target="comment"
                      id={comment.id}
                      what="comment"
                      authorName={comment.author_display_name}
                      reported={comment.reported_by_me}
                      small
                    />
                  )}
                </div>
              </div>
            </li>
          ))}
        </ol>
      )}
      {open ? <CommentForm action={addCommentAction.bind(null, postId)} /> : null}
    </section>
  );
}
