"use client";

import {
  type TopicResponse,
  type TopicStatus,
  topicCreateSchema,
  topicUpdateSchema,
  type UnitDetailResponse,
} from "@stride/types";
import { ArrowLeft, CheckCircle2, Pencil, Trash2 } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  type FormEvent,
  useCallback,
  useEffect,
  useRef,
  useState,
} from "react";
import { ConfirmDialog } from "@/components/confirm-dialog";
import { Button, buttonVariants } from "@/components/ui/button";
import {
  ApiClientError,
  createTopic,
  deleteTopic,
  deleteUnit,
  getUnit,
  updateTopic,
} from "@/lib/api-client";
import { cn } from "@/lib/utils";

const STATUS_LABELS: Record<TopicStatus, string> = {
  not_started: "Not started",
  in_progress: "In progress",
  completed: "Completed",
};

const STATUS_OPTIONS: TopicStatus[] = [
  "not_started",
  "in_progress",
  "completed",
];

function errorMessage(error: unknown): string {
  if (error instanceof ApiClientError) {
    return error.message;
  }
  return "Something went wrong. Try again.";
}

function percentage(completed: number, total: number): number {
  if (total === 0) {
    return 0;
  }
  return Math.round((completed / total) * 100);
}

function ProgressBar({
  completed,
  total,
}: {
  completed: number;
  total: number;
}) {
  const percent = percentage(completed, total);
  return (
    <div
      aria-valuemax={total}
      aria-valuemin={0}
      aria-valuenow={completed}
      className="h-2 w-full overflow-hidden rounded-full bg-muted"
      role="progressbar"
    >
      <div
        className="h-full rounded-full bg-primary transition-[width]"
        style={{ width: `${percent}%` }}
      />
    </div>
  );
}

export function UnitDetailView({ unitId }: { unitId: string }) {
  const router = useRouter();
  const quickInputRef = useRef<HTMLInputElement>(null);
  const [unit, setUnit] = useState<UnitDetailResponse | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [pendingIds, setPendingIds] = useState<Set<string>>(new Set());
  const [quickTitle, setQuickTitle] = useState("");
  const [adding, setAdding] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editTitle, setEditTitle] = useState("");
  const [editError, setEditError] = useState<string | null>(null);
  const [savingEdit, setSavingEdit] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deletePending, setDeletePending] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoadError(null);
    setUnit(null);
    try {
      const data = await getUnit(unitId);
      setUnit(data);
    } catch (error) {
      setLoadError(errorMessage(error));
    }
  }, [unitId]);

  useEffect(() => {
    void load();
  }, [load]);

  function replaceTopic(updated: TopicResponse) {
    setUnit((current) =>
      current
        ? {
            ...current,
            topics: current.topics.map((item) =>
              item.id === updated.id ? updated : item,
            ),
          }
        : current,
    );
  }

  function setPending(topicId: string, pending: boolean) {
    setPendingIds((current) => {
      const next = new Set(current);
      if (pending) {
        next.add(topicId);
      } else {
        next.delete(topicId);
      }
      return next;
    });
  }

  async function handleToggle(topic: TopicResponse, checked: boolean) {
    const targetStatus: TopicStatus = checked ? "completed" : "not_started";
    if (topic.status === targetStatus) {
      return;
    }
    setActionError(null);
    const previous = topic;
    const optimistic: TopicResponse = {
      ...topic,
      status: targetStatus,
      completedAt:
        targetStatus === "completed" ? new Date().toISOString() : null,
    };
    replaceTopic(optimistic);
    setPending(topic.id, true);
    try {
      const saved = await updateTopic(topic.id, { status: targetStatus });
      replaceTopic(saved);
    } catch (error) {
      replaceTopic(previous);
      setActionError(errorMessage(error));
    } finally {
      setPending(topic.id, false);
    }
  }

  async function handleStatusChange(topic: TopicResponse, status: TopicStatus) {
    if (topic.status === status) {
      return;
    }
    setActionError(null);
    setPending(topic.id, true);
    try {
      const saved = await updateTopic(topic.id, { status });
      replaceTopic(saved);
    } catch (error) {
      setActionError(errorMessage(error));
    } finally {
      setPending(topic.id, false);
    }
  }

  async function handleDeleteTopic(topic: TopicResponse) {
    setActionError(null);
    setPending(topic.id, true);
    try {
      await deleteTopic(topic.id);
      setUnit((current) =>
        current
          ? {
              ...current,
              topics: current.topics.filter((item) => item.id !== topic.id),
            }
          : current,
      );
      if (editingId === topic.id) {
        setEditingId(null);
      }
    } catch (error) {
      setActionError(errorMessage(error));
    } finally {
      setPending(topic.id, false);
    }
  }

  async function handleQuickAdd(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const title = quickTitle.trim();
    if (!title) {
      return;
    }
    const check = topicCreateSchema.safeParse({ title });
    if (!check.success) {
      setActionError(check.error.issues[0]?.message ?? "Invalid topic title.");
      quickInputRef.current?.focus();
      return;
    }
    if (adding) {
      return;
    }
    setAdding(true);
    setActionError(null);
    try {
      const created = await createTopic(unitId, { title: check.data.title });
      setUnit((current) =>
        current
          ? { ...current, topics: [...current.topics, created] }
          : current,
      );
      setQuickTitle("");
    } catch (error) {
      setActionError(errorMessage(error));
    } finally {
      setAdding(false);
      quickInputRef.current?.focus();
    }
  }

  function startEdit(topic: TopicResponse) {
    setEditingId(topic.id);
    setEditTitle(topic.title);
    setEditError(null);
  }

  function cancelEdit() {
    setEditingId(null);
    setEditTitle("");
    setEditError(null);
  }

  async function handleSaveEdit(
    event: FormEvent<HTMLFormElement>,
    topic: TopicResponse,
  ) {
    event.preventDefault();
    const check = topicUpdateSchema.safeParse({ title: editTitle.trim() });
    if (!check.success) {
      setEditError(check.error.issues[0]?.message ?? "Invalid topic title.");
      return;
    }
    setSavingEdit(true);
    setEditError(null);
    try {
      const saved = await updateTopic(topic.id, {
        title: check.data.title ?? "",
      });
      replaceTopic(saved);
      setEditingId(null);
      setEditTitle("");
    } catch (error) {
      setEditError(errorMessage(error));
    } finally {
      setSavingEdit(false);
    }
  }

  async function handleDeleteUnit() {
    setDeletePending(true);
    setDeleteError(null);
    try {
      await deleteUnit(unitId);
      router.push("/dashboard");
    } catch (error) {
      setDeleteError(errorMessage(error));
      setDeletePending(false);
    }
  }

  if (loadError) {
    return (
      <main className="mx-auto flex w-full max-w-3xl flex-1 flex-col gap-4 p-4 sm:p-8">
        <div
          className="flex flex-col items-start gap-3 rounded-lg border border-destructive/50 bg-destructive/10 p-4"
          role="alert"
        >
          <p className="text-destructive text-sm">{loadError}</p>
          <div className="flex gap-2">
            <Button onClick={() => void load()} variant="outline">
              Try again
            </Button>
            <Link
              className={buttonVariants({ variant: "outline" })}
              href="/dashboard"
            >
              Back to dashboard
            </Link>
          </div>
        </div>
      </main>
    );
  }

  if (!unit) {
    return (
      <main className="mx-auto flex w-full max-w-3xl flex-1 flex-col gap-4 p-4 sm:p-8">
        <output className="text-muted-foreground text-sm">
          Loading unit...
        </output>
      </main>
    );
  }

  const topics = unit.topics;
  const totalTopics = topics.length;
  const completedTopics = topics.filter((t) => t.status === "completed").length;
  const hasTopics = totalTopics > 0;
  const allCompleted = hasTopics && completedTopics === totalTopics;
  const topicCountLabel = `${totalTopics} ${totalTopics === 1 ? "topic" : "topics"}`;

  return (
    <main className="mx-auto flex w-full max-w-3xl flex-1 flex-col gap-6 p-4 sm:p-8">
      <div>
        <Link
          className="inline-flex items-center gap-1 text-muted-foreground text-xs hover:text-foreground"
          href="/dashboard"
        >
          <ArrowLeft aria-hidden="true" className="size-3" />
          Dashboard
        </Link>
      </div>

      <header className="flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="font-semibold text-2xl tracking-tight">
              {unit.title}
            </h1>
            {unit.code ? (
              <span className="rounded bg-muted px-1.5 py-0.5 text-muted-foreground text-xs">
                {unit.code}
              </span>
            ) : null}
          </div>
          <p className="mt-1 text-muted-foreground text-sm">
            Year {unit.year}, Semester {unit.semester}
          </p>
          {unit.description ? (
            <p className="mt-3 max-w-2xl text-sm">{unit.description}</p>
          ) : null}
        </div>
        <div className="flex items-center gap-2">
          <Link
            className={buttonVariants({ variant: "outline" })}
            href={`/units/${unitId}/edit`}
          >
            Edit
          </Link>
          <Button
            onClick={() => {
              setDeleteError(null);
              setDeleteOpen(true);
            }}
            variant="destructive"
          >
            Delete
          </Button>
        </div>
      </header>

      <section
        aria-label="Unit progress"
        className="rounded-lg border border-border bg-card p-4"
      >
        {hasTopics ? (
          <div className="flex flex-col gap-2">
            <div className="flex items-center justify-between gap-3 text-sm">
              <span>
                {completedTopics} of {totalTopics} topics
              </span>
              <span className="text-muted-foreground text-xs tabular-nums">
                {percentage(completedTopics, totalTopics)}%
              </span>
            </div>
            <ProgressBar completed={completedTopics} total={totalTopics} />
          </div>
        ) : (
          <p className="text-muted-foreground text-sm">No topics yet</p>
        )}
        {allCompleted ? (
          <div className="mt-4 flex items-center gap-2 rounded-lg border border-border bg-muted/50 p-3">
            <CheckCircle2 aria-hidden="true" className="size-4" />
            <p className="font-medium text-sm">
              Unit completed. All {topicCountLabel} done.
            </p>
          </div>
        ) : null}
      </section>

      {actionError ? (
        <div
          className="rounded-lg border border-destructive/50 bg-destructive/10 p-3"
          role="alert"
        >
          <p className="text-destructive text-sm">{actionError}</p>
        </div>
      ) : null}

      <section className="flex flex-col gap-3" aria-label="Topics">
        <h2 className="font-medium text-sm">Topics</h2>

        {!hasTopics ? (
          <div className="rounded-lg border border-border border-dashed p-6 text-center">
            <p className="text-muted-foreground text-sm">
              No topics yet. Add your first topic below to start tracking
              progress.
            </p>
          </div>
        ) : (
          <ul className="flex flex-col gap-2">
            {topics.map((topic) => {
              const pending = pendingIds.has(topic.id);
              const isEditing = editingId === topic.id;
              const completed = topic.status === "completed";
              return (
                <li
                  className="rounded-lg border border-border bg-card p-3"
                  key={topic.id}
                >
                  {isEditing ? (
                    <form
                      className="flex flex-col gap-2"
                      onSubmit={(event) => void handleSaveEdit(event, topic)}
                    >
                      <div className="flex flex-wrap items-center gap-2">
                        <label className="sr-only" htmlFor={`edit-${topic.id}`}>
                          Topic title
                        </label>
                        <input
                          className="h-9 min-w-0 flex-1 rounded-lg border border-input bg-background px-3 text-sm outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50"
                          id={`edit-${topic.id}`}
                          maxLength={200}
                          onChange={(event) => setEditTitle(event.target.value)}
                          onKeyDown={(event) => {
                            if (event.key === "Escape") {
                              cancelEdit();
                            }
                          }}
                          value={editTitle}
                        />
                        <Button disabled={savingEdit} size="sm" type="submit">
                          {savingEdit ? "Saving..." : "Save"}
                        </Button>
                        <Button
                          disabled={savingEdit}
                          onClick={cancelEdit}
                          size="sm"
                          type="button"
                          variant="outline"
                        >
                          Cancel
                        </Button>
                      </div>
                      {editError ? (
                        <p className="text-destructive text-sm" role="alert">
                          {editError}
                        </p>
                      ) : null}
                    </form>
                  ) : (
                    <div className="flex flex-wrap items-center gap-3">
                      <input
                        aria-label={`Mark ${topic.title} as completed`}
                        checked={completed}
                        className="size-4 accent-foreground"
                        disabled={pending}
                        onChange={(event) =>
                          void handleToggle(topic, event.target.checked)
                        }
                        type="checkbox"
                      />
                      <span
                        className={cn(
                          "min-w-0 flex-1 break-words text-sm",
                          completed && "text-muted-foreground line-through",
                        )}
                      >
                        {topic.title}
                      </span>
                      <label className="sr-only" htmlFor={`status-${topic.id}`}>
                        Status for {topic.title}
                      </label>
                      <select
                        aria-label={`Status for ${topic.title}`}
                        className="h-8 rounded-lg border border-input bg-background px-2 text-xs outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50"
                        disabled={pending}
                        id={`status-${topic.id}`}
                        onChange={(event) =>
                          void handleStatusChange(
                            topic,
                            event.target.value as TopicStatus,
                          )
                        }
                        value={topic.status}
                      >
                        {STATUS_OPTIONS.map((status) => (
                          <option key={status} value={status}>
                            {STATUS_LABELS[status]}
                          </option>
                        ))}
                      </select>
                      <Button
                        aria-label={`Edit ${topic.title}`}
                        disabled={pending}
                        onClick={() => startEdit(topic)}
                        size="icon-sm"
                        type="button"
                        variant="ghost"
                      >
                        <Pencil aria-hidden="true" />
                      </Button>
                      <Button
                        aria-label={`Delete ${topic.title}`}
                        disabled={pending}
                        onClick={() => void handleDeleteTopic(topic)}
                        size="icon-sm"
                        type="button"
                        variant="ghost"
                      >
                        <Trash2 aria-hidden="true" />
                      </Button>
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
        )}

        <form className="pt-1" onSubmit={handleQuickAdd}>
          <label className="sr-only" htmlFor="quick-add-topic">
            Add a topic
          </label>
          <input
            aria-label="Add a topic"
            className="h-10 w-full rounded-lg border border-input bg-background px-3 text-sm outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50"
            id="quick-add-topic"
            maxLength={200}
            onChange={(event) => setQuickTitle(event.target.value)}
            placeholder="Add a topic and press Enter"
            ref={quickInputRef}
            value={quickTitle}
          />
        </form>
      </section>

      <ConfirmDialog
        confirmLabel="Delete unit"
        description={`This will permanently delete the unit and its ${topicCountLabel}.`}
        error={deleteError}
        onCancel={() => {
          if (!deletePending) {
            setDeleteOpen(false);
          }
        }}
        onConfirm={() => void handleDeleteUnit()}
        open={deleteOpen}
        pending={deletePending}
        title="Delete unit"
      />
    </main>
  );
}
