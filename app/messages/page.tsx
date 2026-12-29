import { PaperPlaneIcon } from "@/components/jettison/icons"

export default function MessagesEmptyPage() {
  return (
    <div className="flex flex-col items-center justify-center text-center rounded-xl border border-dashed border-hairline bg-card/30 p-10 min-h-[60vh]">
      <span className="h-14 w-14 inline-flex items-center justify-center rounded-full bg-ember-soft text-ember mb-4">
        <PaperPlaneIcon className="h-6 w-6" />
      </span>
      <h2 className="font-display text-2xl text-ink text-balance">
        Pick up where you left off.
      </h2>
      <p className="text-sm text-secondary mt-2 max-w-sm leading-relaxed">
        Select a conversation to read the thread, or start a new trip note with
        someone you travel with.
      </p>
    </div>
  )
}
