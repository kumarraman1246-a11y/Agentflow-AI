"use client";

import { Download, Plus, RefreshCw, Search, Upload, Users } from "lucide-react";
import Link from "next/link";
import { useCallback, useEffect, useRef, useState, type FormEvent } from "react";
import { toast } from "sonner";
import { serializeCustomersToCsv } from "@/modules/customers/services/customer-csv.service";

import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Loader } from "@/components/ui/loader";
import { Textarea } from "@/components/ui/textarea";
import { useAppDispatch, useAppSelector } from "@/lib/store/hooks";
import {
  createCustomer,
  exportCustomers,
  fetchCustomers,
  importCustomers,
  setCustomersLimit,
  setCustomersPage,
} from "@/modules/customers/store/customers.slice";

export function CustomersDashboard() {
  const dispatch = useAppDispatch();
  const {
    items: customers,
    loading,
    submitting,
    importing,
    exporting,
    page,
    limit,
    total,
    totalPages,
  } = useAppSelector((state) => state.customers);
  const [searchQuery, setSearchQuery] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const csvInputRef = useRef<HTMLInputElement | null>(null);

  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [company, setCompany] = useState("");
  const [notes, setNotes] = useState("");

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(searchQuery.trim());
      dispatch(setCustomersPage(1));
    }, 250);
    return () => clearTimeout(timer);
  }, [searchQuery, dispatch]);

  const loadCustomers = useCallback(
    async (
      targetPage = page,
      targetLimit = limit,
      targetSearch = debouncedSearch,
    ) => {
      const action = await dispatch(
        fetchCustomers({
          page: targetPage,
          limit: targetLimit,
          search: targetSearch || undefined,
        }),
      );
      if (fetchCustomers.rejected.match(action)) {
        toast.error(action.payload ?? "Failed to load customers.");
      }
    },
    [dispatch, page, limit, debouncedSearch],
  );

  useEffect(() => {
    void loadCustomers(page, limit, debouncedSearch);
  }, [loadCustomers, page, limit, debouncedSearch]);

  async function handleCreateCustomer(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!name.trim() || submitting) return;

    const action = await dispatch(
      createCustomer({
        name: name.trim(),
        email: email.trim() || undefined,
        phone: phone.trim() || undefined,
        company: company.trim() || undefined,
        notes: notes.trim() || undefined,
      }),
    );

    if (createCustomer.rejected.match(action)) {
      toast.error(action.payload ?? "Failed to create customer.");
      return;
    }

    toast.success(`Customer "${action.payload.name}" created.`);
    setName("");
    setEmail("");
    setPhone("");
    setCompany("");
    setNotes("");
    dispatch(setCustomersPage(1));
    await loadCustomers(1, limit, debouncedSearch);
  }

  async function handleExportCsv() {
    const action = await dispatch(exportCustomers());
    const allRows = exportCustomers.fulfilled.match(action)
      ? action.payload
      : customers;
    if (allRows.length === 0) {
      toast.error("No customers to export.");
      return;
    }
    const csv = serializeCustomersToCsv(allRows);
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `customers-${Date.now()}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }

  async function handleImportCsvFile(file: File) {
    try {
      const csv = await file.text();
      const action = await dispatch(importCustomers({ csv }));
      if (importCustomers.rejected.match(action)) {
        toast.error(action.payload ?? "Failed to import CSV.");
        return;
      }
      toast.success(`Imported ${action.payload} customer(s).`);
      dispatch(setCustomersPage(1));
      await loadCustomers(1, limit, debouncedSearch);
    } catch {
      toast.error("Failed to read or import CSV file.");
    } finally {
      if (csvInputRef.current) csvInputRef.current.value = "";
    }
  }

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-zinc-900 sm:text-2xl">
            Customers
          </h1>
          <p className="mt-1 text-sm text-zinc-500">
            Manage workspace customer records used by AI Chat and Workflows.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <input
            ref={csvInputRef}
            type="file"
            accept=".csv,text/csv"
            className="hidden"
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) void handleImportCsvFile(file);
            }}
          />
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => csvInputRef.current?.click()}
            loading={importing}
          >
            {!importing && <Upload className="mr-1.5 h-3.5 w-3.5" />}
            Import CSV
          </Button>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => void handleExportCsv()}
            loading={exporting}
            disabled={total === 0 && customers.length === 0}
          >
            {!exporting && <Download className="mr-1.5 h-3.5 w-3.5" />}
            Export CSV
          </Button>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => void loadCustomers()}
            disabled={loading}
          >
            <RefreshCw
              className={`mr-1.5 h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`}
            />
            Refresh
          </Button>
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <Card className="lg:col-span-1">
          <CardHeader>
            <CardTitle className="text-base">Add Customer</CardTitle>
            <CardDescription>
              Create a new customer profile in your active workspace.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleCreateCustomer} className="space-y-3">
              <div className="space-y-1">
                <label className="text-xs font-medium text-zinc-700">
                  Full Name *
                </label>
                <Input
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="e.g. John Doe"
                  required
                />
              </div>

              <div className="space-y-1">
                <label className="text-xs font-medium text-zinc-700">
                  Email
                </label>
                <Input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="e.g. john@acme.com"
                />
              </div>

              <div className="space-y-1">
                <label className="text-xs font-medium text-zinc-700">
                  Phone
                </label>
                <Input
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="e.g. +1 555-0100"
                />
              </div>

              <div className="space-y-1">
                <label className="text-xs font-medium text-zinc-700">
                  Company
                </label>
                <Input
                  value={company}
                  onChange={(e) => setCompany(e.target.value)}
                  placeholder="e.g. Acme Corp"
                />
              </div>

              <div className="space-y-1">
                <label className="text-xs font-medium text-zinc-700">
                  Notes
                </label>
                <Textarea
                  rows={3}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Background, interests, or onboarding notes..."
                />
              </div>

              <Button
                type="submit"
                className="w-full"
                loading={submitting}
                disabled={!name.trim()}
              >
                {!submitting && <Plus className="mr-1.5 h-4 w-4" />}
                Create Customer
              </Button>
            </form>
          </CardContent>
        </Card>

        <Card className="lg:col-span-2">
          <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-3 space-y-0">
            <div>
              <CardTitle className="flex items-center gap-2 text-base">
                <Users className="h-4 w-4 text-zinc-500" />
                Customer Directory ({total})
              </CardTitle>
              <CardDescription>
                Searchable by name, email, or company.
              </CardDescription>
            </div>
            <div className="relative w-full sm:w-56">
              <Search className="pointer-events-none absolute top-2.5 left-2.5 h-3.5 w-3.5 text-zinc-400" />
              <Input
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Filter customers..."
                className="h-8 pl-8 text-xs"
              />
            </div>
          </CardHeader>
          <CardContent>
            {loading && customers.length === 0 ? (
              <Loader centered label="Loading customers" />
            ) : customers.length === 0 ? (
              <p className="py-8 text-center text-sm text-zinc-500">
                No customers found. Add your first customer using the form.
              </p>
            ) : (
              <>
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-sm">
                    <thead className="border-b text-xs uppercase text-zinc-500">
                      <tr>
                        <th className="py-2 pr-3">Sr.</th>
                        <th className="py-2 pr-4">Name</th>
                        <th className="py-2 pr-4">Email</th>
                        <th className="py-2 pr-4">Company</th>
                        <th className="py-2">Notes</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y">
                      {customers.map((c, idx) => (
                        <tr key={c.id}>
                          <td className="py-2.5 pr-3 text-xs text-zinc-500">
                            {(page - 1) * limit + idx + 1}
                          </td>
                          <td className="py-2.5 pr-4 font-medium text-zinc-900">
                            <Link
                              href={`/customers/${c.id}`}
                              className="text-zinc-900 underline-offset-4 hover:text-blue-600 hover:underline"
                            >
                              {c.name}
                            </Link>
                          </td>
                          <td className="py-2.5 pr-4 text-xs text-zinc-600">
                            {c.email ?? "—"}
                          </td>
                          <td className="py-2.5 pr-4 text-xs text-zinc-600">
                            {c.company ?? "—"}
                          </td>
                          <td className="max-w-xs truncate py-2.5 text-xs text-zinc-500">
                            {c.notes ?? "—"}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t pt-3 text-xs text-zinc-600">
                  <div className="flex items-center gap-2">
                    <span>Rows per page:</span>
                    <select
                      aria-label="Rows per page"
                      value={limit}
                      onChange={(e) => {
                        dispatch(setCustomersLimit(Number(e.target.value)));
                        dispatch(setCustomersPage(1));
                      }}
                      className="rounded-md border border-zinc-200 bg-white px-2 py-1 text-xs font-medium text-zinc-800"
                    >
                      <option value={10}>10</option>
                      <option value={25}>25</option>
                      <option value={50}>50</option>
                      <option value={100}>100</option>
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
                      onClick={() => dispatch(setCustomersPage(Math.max(1, page - 1)))}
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
                      onClick={() => dispatch(setCustomersPage(Math.min(totalPages, page + 1)))}
                    >
                      Next
                    </Button>
                  </div>
                </div>
              </>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
