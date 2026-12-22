"use client";

import {
  CheckSquare,
  Columns3,
  List,
  Plus,
  RefreshCw,
  Search,
  Trash2,
} from "lucide-react";
import Link from "next/link";
import { useCallback, useEffect, useState, type FormEvent } from "react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { Input } from "@/components/ui/input";
import { Loader } from "@/components/ui/loader";
import { Select } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { useAppDispatch, useAppSelector } from "@/lib/store/hooks";
import { fetchCustomers } from "@/modules/customers/store/customers.slice";
import {
  createTask,
  deleteTask,
  fetchTasks,
  setTasksLimit,
  setTasksPage,
  updateTask,
  type TaskPriority,
  type TaskRow,
  type TaskStatus,
} from "@/modules/tasks/store/tasks.slice";

const STATUS_LABELS: Record<TaskStatus, string> = {
  pending: "Pending",
  in_progress: "In Progress",
  completed: "Completed",
  cancelled: "Cancelled",
};

const PRIORITY_BADGE: Record<TaskPriority, "neutral" | "warning" | "danger"> = {
  low: "neutral",
  medium: "warning",
  high: "danger",
};

const KANBAN_COLUMNS: Array<{ status: TaskStatus; label: string }> = [
  { status: "pending", label: "Pending" },
  { status: "in_progress", label: "In Progress" },
  { status: "completed", label: "Completed" },
];

export function TasksDashboard() {
  const dispatch = useAppDispatch();
  const {
    items: tasks,
    loading,
    refreshing,
    submitting,
    updatingId,
    deletingId,
    page,
    limit,
    total,
    totalPages,
  } = useAppSelector((state) => state.tasks);
  const customers = useAppSelector((state) => state.customers.items);

  const [viewMode, setViewMode] = useState<"list" | "kanban">("list");
  const [statusFilter, setStatusFilter] = useState("");
  const [priorityFilter, setPriorityFilter] = useState("");
  const [searchQuery, setSearchQuery] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [deleteTarget, setDeleteTarget] = useState<TaskRow | null>(null);

  // Form state
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [priority, setPriority] = useState<TaskPriority>("medium");
  const [customerId, setCustomerId] = useState("");
  const [dueAt, setDueAt] = useState("");

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(searchQuery.trim());
      dispatch(setTasksPage(1));
    }, 250);
    return () => clearTimeout(timer);
  }, [searchQuery, dispatch]);

  const loadTasks = useCallback(async () => {
    const action = await dispatch(
      fetchTasks({
        page,
        limit,
        status: statusFilter || undefined,
        priority: priorityFilter || undefined,
        search: debouncedSearch || undefined,
      }),
    );
    if (fetchTasks.rejected.match(action)) {
      toast.error(action.payload ?? "Failed to load tasks.");
    }
  }, [dispatch, page, limit, statusFilter, priorityFilter, debouncedSearch]);

  useEffect(() => {
    void loadTasks();
  }, [loadTasks]);

  useEffect(() => {
    if (customers.length === 0) {
      void dispatch(fetchCustomers({ page: 1, limit: 100 }));
    }
  }, [dispatch, customers.length]);

  async function handleCreateTask(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!title.trim() || submitting) return;

    const action = await dispatch(
      createTask({
        title: title.trim(),
        description: description.trim() || undefined,
        priority,
        customerId: customerId || undefined,
        dueAt: dueAt || undefined,
      }),
    );

    if (createTask.rejected.match(action)) {
      toast.error(action.payload ?? "Failed to create task.");
      return;
    }

    toast.success(`Task "${action.payload.title}" created.`);
    setTitle("");
    setDescription("");
    setPriority("medium");
    setCustomerId("");
    setDueAt("");
    dispatch(setTasksPage(1));
    await loadTasks();
  }

  async function handleStatusChange(taskId: string, nextStatus: TaskStatus) {
    const action = await dispatch(updateTask({ taskId, status: nextStatus }));
    if (updateTask.rejected.match(action)) {
      toast.error(action.payload ?? "Failed to update task.");
      return;
    }
    toast.success(`Task marked ${STATUS_LABELS[nextStatus]}.`);
  }

  async function handleConfirmDelete() {
    if (!deleteTarget) return;
    const action = await dispatch(deleteTask(deleteTarget.id));
    if (deleteTask.rejected.match(action)) {
      toast.error(action.payload ?? "Failed to delete task.");
      return;
    }
    toast.success("Task deleted.");
    setDeleteTarget(null);
  }

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-zinc-900 sm:text-2xl">
            Tasks
          </h1>
          <p className="mt-1 text-sm text-zinc-500">
            Track follow-up tasks created manually or by AI Agents and
            Workflows.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex rounded-lg border border-zinc-200 bg-white p-0.5">
            <button
              type="button"
              onClick={() => setViewMode("list")}
              className={`inline-flex cursor-pointer items-center gap-1.5 rounded-md px-2.5 py-1 text-xs font-medium ${
                viewMode === "list"
                  ? "bg-zinc-900 text-white"
                  : "text-zinc-600 hover:text-zinc-900"
              }`}
            >
              <List className="h-3.5 w-3.5" />
              List
            </button>
            <button
              type="button"
              onClick={() => setViewMode("kanban")}
              className={`inline-flex cursor-pointer items-center gap-1.5 rounded-md px-2.5 py-1 text-xs font-medium ${
                viewMode === "kanban"
                  ? "bg-zinc-900 text-white"
                  : "text-zinc-600 hover:text-zinc-900"
              }`}
            >
              <Columns3 className="h-3.5 w-3.5" />
              Board
            </button>
          </div>

          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => void loadTasks()}
            disabled={loading || refreshing}
          >
            <RefreshCw
              className={`mr-1.5 h-3.5 w-3.5 ${loading || refreshing ? "animate-spin" : ""}`}
            />
            Refresh
          </Button>
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <Card className="lg:col-span-1">
          <CardHeader>
            <CardTitle className="text-base">New Task</CardTitle>
            <CardDescription>
              Create a workspace task and optionally link it to a customer.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleCreateTask} className="space-y-3">
              <div className="space-y-1">
                <label className="text-xs font-medium text-zinc-700">
                  Title *
                </label>
                <Input
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="e.g. Follow up on onboarding"
                  required
                />
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <div className="space-y-1">
                  <label className="text-xs font-medium text-zinc-700">
                    Priority
                  </label>
                  <Select
                    aria-label="Task priority"
                    value={priority}
                    onChange={(e) =>
                      setPriority(e.target.value as TaskPriority)
                    }
                  >
                    <option value="low">Low</option>
                    <option value="medium">Medium</option>
                    <option value="high">High</option>
                  </Select>
                </div>

                <div className="space-y-1">
                  <label className="text-xs font-medium text-zinc-700">
                    Due Date
                  </label>
                  <Input
                    type="date"
                    value={dueAt}
                    onChange={(e) => setDueAt(e.target.value)}
                  />
                </div>
              </div>

              <div className="space-y-1">
                <label className="text-xs font-medium text-zinc-700">
                  Customer (optional)
                </label>
                <Select
                  aria-label="Linked customer"
                  value={customerId}
                  onChange={(e) => setCustomerId(e.target.value)}
                >
                  <option value="">No customer linked</option>
                  {customers.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                      {c.company ? ` (${c.company})` : ""}
                    </option>
                  ))}
                </Select>
              </div>

              <div className="space-y-1">
                <label className="text-xs font-medium text-zinc-700">
                  Description
                </label>
                <Textarea
                  rows={3}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Details or next steps..."
                />
              </div>

              <Button
                type="submit"
                className="w-full"
                loading={submitting}
                disabled={!title.trim()}
              >
                {!submitting && <Plus className="mr-1.5 h-4 w-4" />}
                Create Task
              </Button>
            </form>
          </CardContent>
        </Card>

        <Card className="lg:col-span-2">
          <CardHeader className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <CardTitle className="flex items-center gap-2 text-base">
                  <CheckSquare className="h-4 w-4 text-zinc-500" />
                  Task List ({total})
                </CardTitle>
                <CardDescription>
                  Filter by status, priority, or keyword.
                </CardDescription>
              </div>

              <div className="relative w-full sm:w-52">
                <Search className="pointer-events-none absolute top-2.5 left-2.5 h-3.5 w-3.5 text-zinc-400" />
                <Input
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search tasks..."
                  className="h-8 pl-8 text-xs"
                />
              </div>
            </div>

            <div className="flex flex-wrap gap-2">
              <Select
                aria-label="Filter by status"
                value={statusFilter}
                onChange={(e) => {
                  setStatusFilter(e.target.value);
                  dispatch(setTasksPage(1));
                }}
                className="h-8 w-36 text-xs"
              >
                <option value="">All statuses</option>
                <option value="pending">Pending</option>
                <option value="in_progress">In Progress</option>
                <option value="completed">Completed</option>
                <option value="cancelled">Cancelled</option>
              </Select>

              <Select
                aria-label="Filter by priority"
                value={priorityFilter}
                onChange={(e) => {
                  setPriorityFilter(e.target.value);
                  dispatch(setTasksPage(1));
                }}
                className="h-8 w-36 text-xs"
              >
                <option value="">All priorities</option>
                <option value="high">High</option>
                <option value="medium">Medium</option>
                <option value="low">Low</option>
              </Select>
            </div>
          </CardHeader>

          <CardContent>
            {loading && tasks.length === 0 ? (
              <Loader centered label="Loading tasks" />
            ) : tasks.length === 0 ? (
              <p className="py-8 text-center text-sm text-zinc-500">
                No tasks found. Create your first task using the form.
              </p>
            ) : viewMode === "kanban" ? (
              <div className="grid gap-3 md:grid-cols-3">
                {KANBAN_COLUMNS.map((col) => {
                  const colTasks = tasks.filter((t) => t.status === col.status);
                  return (
                    <div
                      key={col.status}
                      className="rounded-lg border border-zinc-200 bg-zinc-50/70 p-3"
                    >
                      <div className="mb-2.5 flex items-center justify-between text-xs font-semibold text-zinc-700">
                        <span>{col.label}</span>
                        <span className="rounded-full bg-zinc-200 px-2 py-0.5 text-[11px]">
                          {colTasks.length}
                        </span>
                      </div>
                      <div className="space-y-2">
                        {colTasks.map((task) => (
                          <div
                            key={task.id}
                            className="rounded-md border border-zinc-200 bg-white p-3 text-xs shadow-2xs"
                          >
                            <div className="flex items-start justify-between gap-2">
                              <p className="font-medium text-zinc-900">
                                {task.title}
                              </p>
                              <Badge variant={PRIORITY_BADGE[task.priority]}>
                                {task.priority}
                              </Badge>
                            </div>
                            {task.customerName && task.customerId && (
                              <Link
                                href={`/customers/${task.customerId}`}
                                className="mt-1 inline-block text-[11px] font-medium text-blue-600 hover:underline"
                              >
                                {task.customerName}
                              </Link>
                            )}
                            <div className="mt-2.5 flex items-center justify-between gap-2">
                              <select
                                aria-label={`Status for ${task.title}`}
                                value={task.status}
                                disabled={updatingId === task.id}
                                onChange={(e) =>
                                  void handleStatusChange(
                                    task.id,
                                    e.target.value as TaskStatus,
                                  )
                                }
                                className="rounded border border-zinc-200 bg-zinc-50 px-1.5 py-1 text-[11px]"
                              >
                                <option value="pending">Pending</option>
                                <option value="in_progress">In Progress</option>
                                <option value="completed">Completed</option>
                                <option value="cancelled">Cancelled</option>
                              </select>
                              <button
                                type="button"
                                onClick={() => setDeleteTarget(task)}
                                aria-label={`Delete ${task.title}`}
                                className="cursor-pointer rounded p-1 text-zinc-400 hover:bg-red-50 hover:text-red-600"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </button>
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  );
                })}
              </div>
            ) : (
              <>
                <div className="divide-y divide-zinc-100">
                  {tasks.map((task) => (
                    <div
                      key={task.id}
                      className="flex flex-wrap items-start justify-between gap-3 py-3"
                    >
                      <div className="min-w-0 flex-1 space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <p className="text-sm font-medium text-zinc-900">
                            {task.title}
                          </p>
                          <Badge variant={PRIORITY_BADGE[task.priority]}>
                            {task.priority}
                          </Badge>
                        </div>
                        {task.description && (
                          <p className="text-xs text-zinc-600">
                            {task.description}
                          </p>
                        )}
                        <div className="flex flex-wrap items-center gap-3 text-[11px] text-zinc-500">
                          {task.customerName && task.customerId && (
                            <Link
                              href={`/customers/${task.customerId}`}
                              className="font-medium text-blue-600 hover:underline"
                            >
                              Customer: {task.customerName}
                            </Link>
                          )}
                          {task.dueAt && (
                            <span>
                              Due: {new Date(task.dueAt).toLocaleDateString()}
                            </span>
                          )}
                          <span>
                            Created:{" "}
                            {new Date(task.createdAt).toLocaleDateString()}
                          </span>
                        </div>
                      </div>

                      <div className="flex items-center gap-2">
                        <select
                          aria-label={`Change status for ${task.title}`}
                          value={task.status}
                          disabled={updatingId === task.id}
                          onChange={(e) =>
                            void handleStatusChange(
                              task.id,
                              e.target.value as TaskStatus,
                            )
                          }
                          className="rounded-md border border-zinc-200 bg-white px-2 py-1 text-xs font-medium text-zinc-800"
                        >
                          <option value="pending">Pending</option>
                          <option value="in_progress">In Progress</option>
                          <option value="completed">Completed</option>
                          <option value="cancelled">Cancelled</option>
                        </select>
                        <button
                          type="button"
                          onClick={() => setDeleteTarget(task)}
                          aria-label={`Delete ${task.title}`}
                          className="cursor-pointer rounded-md border border-zinc-200 p-1.5 text-zinc-500 hover:border-red-200 hover:bg-red-50 hover:text-red-600"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>

                {total > 0 && (
                  <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t pt-3 text-xs text-zinc-600">
                    <div className="flex items-center gap-2">
                      <span>Rows per page:</span>
                      <select
                        aria-label="Rows per page"
                        value={limit}
                        onChange={(e) =>
                          dispatch(setTasksLimit(Number(e.target.value)))
                        }
                        className="rounded-md border border-zinc-200 bg-white px-2 py-1 text-xs font-medium text-zinc-800"
                      >
                        <option value={10}>10</option>
                        <option value={25}>25</option>
                        <option value={50}>50</option>
                      </select>
                      <span className="text-zinc-500">
                        Showing {(page - 1) * limit + 1}–
                        {Math.min(page * limit, total)} of {total}
                      </span>
                    </div>

                    <div className="flex items-center gap-1.5">
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        disabled={page <= 1 || loading}
                        onClick={() =>
                          dispatch(setTasksPage(Math.max(1, page - 1)))
                        }
                      >
                        Previous
                      </Button>
                      <span className="px-2 font-medium text-zinc-700">
                        Page {page} of {totalPages}
                      </span>
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        disabled={page >= totalPages || loading}
                        onClick={() =>
                          dispatch(setTasksPage(Math.min(totalPages, page + 1)))
                        }
                      >
                        Next
                      </Button>
                    </div>
                  </div>
                )}
              </>
            )}
          </CardContent>
        </Card>
      </div>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleConfirmDelete}
        title="Delete Task"
        description={`Are you sure you want to delete "${deleteTarget?.title ?? ""}"? This cannot be undone.`}
        confirmLabel="Delete"
        loading={Boolean(deletingId)}
      />
    </div>
  );
}
