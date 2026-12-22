"use client";

import {
  ArrowLeft,
  CheckSquare,
  Plus,
  Save,
  Trash2,
  User,
} from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState, type FormEvent } from "react";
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
import {
  clearCustomerDetail,
  deleteCustomer,
  fetchCustomerDetail,
  updateCustomer,
} from "@/modules/customers/store/customers.slice";
import { createTask, type TaskPriority } from "@/modules/tasks/store/tasks.slice";

export function CustomerDetailView({ customerId }: { customerId: string }) {
  const router = useRouter();
  const dispatch = useAppDispatch();
  const { selectedDetail, loadingDetail, updating, deleting } = useAppSelector(
    (state) => state.customers,
  );
  const creatingTask = useAppSelector((state) => state.tasks.submitting);

  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [company, setCompany] = useState("");
  const [notes, setNotes] = useState("");
  const [confirmDeleteOpen, setConfirmDeleteOpen] = useState(false);

  const [taskTitle, setTaskTitle] = useState("");
  const [taskPriority, setTaskPriority] = useState<TaskPriority>("medium");

  useEffect(() => {
    void dispatch(fetchCustomerDetail(customerId)).then((action) => {
      if (fetchCustomerDetail.fulfilled.match(action)) {
        const c = action.payload;
        setName(c.name);
        setEmail(c.email ?? "");
        setPhone(c.phone ?? "");
        setCompany(c.company ?? "");
        setNotes(c.notes ?? "");
      } else {
        toast.error(action.payload ?? "Failed to load customer details.");
      }
    });
    return () => {
      dispatch(clearCustomerDetail());
    };
  }, [dispatch, customerId]);

  async function handleSaveCustomer(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!name.trim() || updating) return;

    const action = await dispatch(
      updateCustomer({
        customerId,
        name: name.trim(),
        email: email.trim() || null,
        phone: phone.trim() || null,
        company: company.trim() || null,
        notes: notes.trim() || null,
      }),
    );

    if (updateCustomer.rejected.match(action)) {
      toast.error(action.payload ?? "Failed to update customer.");
      return;
    }
    toast.success("Customer updated.");
  }

  async function handleDeleteCustomer() {
    const action = await dispatch(deleteCustomer(customerId));
    if (deleteCustomer.rejected.match(action)) {
      toast.error(action.payload ?? "Failed to delete customer.");
      return;
    }
    toast.success("Customer deleted.");
    router.push("/customers");
  }

  async function handleCreateLinkedTask(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!taskTitle.trim() || creatingTask) return;

    const action = await dispatch(
      createTask({
        title: taskTitle.trim(),
        priority: taskPriority,
        customerId,
      }),
    );

    if (createTask.rejected.match(action)) {
      toast.error(action.payload ?? "Failed to create task.");
      return;
    }

    toast.success(`Task "${action.payload.title}" created.`);
    setTaskTitle("");
    await dispatch(fetchCustomerDetail(customerId));
  }

  if (loadingDetail && !selectedDetail) {
    return (
      <div className="mx-auto max-w-5xl rounded-xl border bg-white p-8">
        <Loader centered size="lg" label="Loading customer details" />
      </div>
    );
  }

  if (!selectedDetail) {
    return (
      <div className="mx-auto max-w-5xl space-y-4">
        <Link
          href="/customers"
          className="inline-flex items-center gap-1.5 text-sm text-zinc-500 hover:text-zinc-900"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to Customers
        </Link>
        <div className="rounded-xl border bg-white p-8 text-center text-sm text-zinc-500">
          Customer not found.
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <Link
            href="/customers"
            className="inline-flex items-center gap-1.5 text-xs font-medium text-zinc-500 hover:text-zinc-900"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Back to Customers
          </Link>
          <h1 className="mt-2 flex items-center gap-2 text-xl font-semibold tracking-tight text-zinc-900 sm:text-2xl">
            <User className="h-5 w-5 text-zinc-500" />
            {selectedDetail.name}
          </h1>
          <p className="mt-0.5 text-xs text-zinc-500">
            Added {new Date(selectedDetail.createdAt).toLocaleDateString()}
            {selectedDetail.company ? ` · ${selectedDetail.company}` : ""}
          </p>
        </div>

        <Button
          type="button"
          variant="destructive"
          size="sm"
          onClick={() => setConfirmDeleteOpen(true)}
        >
          <Trash2 className="mr-1.5 h-3.5 w-3.5" />
          Delete Customer
        </Button>
      </div>

      <div className="grid gap-6 lg:grid-cols-12">
        <Card className="lg:col-span-6">
          <CardHeader>
            <CardTitle className="text-base">Customer Profile</CardTitle>
            <CardDescription>
              Edit contact details and workspace notes.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleSaveCustomer} className="space-y-3">
              <div className="space-y-1">
                <label className="text-xs font-medium text-zinc-700">
                  Full Name *
                </label>
                <Input
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  required
                />
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <div className="space-y-1">
                  <label className="text-xs font-medium text-zinc-700">
                    Email
                  </label>
                  <Input
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-medium text-zinc-700">
                    Phone
                  </label>
                  <Input
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                  />
                </div>
              </div>

              <div className="space-y-1">
                <label className="text-xs font-medium text-zinc-700">
                  Company
                </label>
                <Input
                  value={company}
                  onChange={(e) => setCompany(e.target.value)}
                />
              </div>

              <div className="space-y-1">
                <label className="text-xs font-medium text-zinc-700">
                  Notes
                </label>
                <Textarea
                  rows={4}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                />
              </div>

              <Button
                type="submit"
                loading={updating}
                disabled={!name.trim()}
              >
                {!updating && <Save className="mr-1.5 h-3.5 w-3.5" />}
                Save Changes
              </Button>
            </form>
          </CardContent>
        </Card>

        <Card className="lg:col-span-6">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <CheckSquare className="h-4 w-4 text-zinc-500" />
              Linked Tasks ({selectedDetail.tasks.length})
            </CardTitle>
            <CardDescription>
              Follow-up tasks associated with this customer.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <form
              onSubmit={handleCreateLinkedTask}
              className="flex flex-wrap gap-2"
            >
              <Input
                value={taskTitle}
                onChange={(e) => setTaskTitle(e.target.value)}
                placeholder="Add a follow-up task..."
                className="min-w-[180px] flex-1"
              />
              <Select
                aria-label="Task priority"
                value={taskPriority}
                onChange={(e) =>
                  setTaskPriority(e.target.value as TaskPriority)
                }
                className="w-28"
              >
                <option value="low">Low</option>
                <option value="medium">Medium</option>
                <option value="high">High</option>
              </Select>
              <Button
                type="submit"
                size="sm"
                loading={creatingTask}
                disabled={!taskTitle.trim()}
              >
                {!creatingTask && <Plus className="mr-1 h-3.5 w-3.5" />}
                Add
              </Button>
            </form>

            {selectedDetail.tasks.length === 0 ? (
              <p className="py-6 text-center text-xs text-zinc-500">
                No tasks linked to this customer yet.
              </p>
            ) : (
              <div className="divide-y divide-zinc-100 rounded-lg border border-zinc-200">
                {selectedDetail.tasks.map((task) => (
                  <div
                    key={task.id}
                    className="flex items-center justify-between gap-3 px-3.5 py-2.5 text-xs"
                  >
                    <div className="min-w-0">
                      <p className="truncate font-medium text-zinc-900">
                        {task.title}
                      </p>
                      <p className="text-[11px] text-zinc-500">
                        Priority: {task.priority} ·{" "}
                        {new Date(task.createdAt).toLocaleDateString()}
                      </p>
                    </div>
                    <Badge
                      variant={
                        task.status === "completed"
                          ? "success"
                          : task.status === "cancelled"
                            ? "neutral"
                            : "warning"
                      }
                    >
                      {task.status.replace("_", " ")}
                    </Badge>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      <ConfirmDialog
        open={confirmDeleteOpen}
        onClose={() => setConfirmDeleteOpen(false)}
        onConfirm={handleDeleteCustomer}
        title="Delete Customer"
        description={`Delete "${selectedDetail.name}"? Linked tasks will remain in your workspace.`}
        confirmLabel="Delete"
        loading={deleting}
      />
    </div>
  );
}
