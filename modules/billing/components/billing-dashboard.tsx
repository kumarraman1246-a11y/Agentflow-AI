"use client";

import { Check, Cpu, CreditCard, Database, Workflow } from "lucide-react";
import { useEffect } from "react";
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
import { Loader } from "@/components/ui/loader";
import { Select } from "@/components/ui/select";
import { useAppDispatch, useAppSelector } from "@/lib/store/hooks";
import {
  WORKSPACE_PLANS,
  type WorkspacePlanId,
} from "@/modules/billing/plans";
import {
  fetchBillingUsage,
  updateWorkspacePlan,
} from "@/modules/billing/store/billing.slice";
import {
  fetchAllWorkspaces,
  setActiveWorkspaceId,
} from "@/modules/workspaces/store/workspaces.slice";

function QuotaBar({
  label,
  used,
  limit,
  unit,
  icon: Icon,
}: {
  label: string;
  used: number;
  limit: number;
  unit: string;
  icon: typeof Cpu;
}) {
  const pct = limit > 0 ? Math.min(100, Math.round((used / limit) * 100)) : 0;
  const barColor =
    pct >= 90 ? "bg-red-600" : pct >= 75 ? "bg-amber-500" : "bg-zinc-900";

  return (
    <Card>
      <CardHeader className="pb-2">
        <div className="flex items-center justify-between">
          <CardTitle className="flex items-center gap-2 text-sm font-medium text-zinc-700">
            <Icon className="h-4 w-4 text-zinc-500" />
            {label}
          </CardTitle>
          <span className="text-xs font-medium text-zinc-500">{pct}%</span>
        </div>
      </CardHeader>
      <CardContent className="space-y-2">
        <div className="text-2xl font-semibold text-zinc-900">
          {used.toLocaleString()}{" "}
          <span className="text-sm font-normal text-zinc-500">
            / {limit.toLocaleString()} {unit}
          </span>
        </div>
        <div className="h-2 w-full overflow-hidden rounded-full bg-zinc-100">
          <div
            className={`h-full rounded-full transition-all ${barColor}`}
            style={{ width: `${pct}%` }}
          />
        </div>
      </CardContent>
    </Card>
  );
}

export function BillingDashboard() {
  const dispatch = useAppDispatch();
  const { items: workspaces, activeWorkspaceId } = useAppSelector(
    (state) => state.workspaces,
  );
  const { data, loading, updatingPlan } = useAppSelector(
    (state) => state.billing,
  );

  useEffect(() => {
    void dispatch(fetchAllWorkspaces());
  }, [dispatch]);

  useEffect(() => {
    void dispatch(fetchBillingUsage(activeWorkspaceId || undefined));
  }, [dispatch, activeWorkspaceId]);

  async function handleSelectPlan(plan: WorkspacePlanId) {
    if (!data) return;
    const action = await dispatch(
      updateWorkspacePlan({ workspaceId: data.workspace.id, plan }),
    );
    if (updateWorkspacePlan.rejected.match(action)) {
      toast.error(action.payload ?? "Failed to update workspace plan.");
      return;
    }
    toast.success(`Workspace switched to ${WORKSPACE_PLANS[plan].name} plan.`);
    void dispatch(fetchBillingUsage(data.workspace.id));
  }

  const storageMb = data
    ? Number((data.usage.storageBytes / (1024 * 1024)).toFixed(2))
    : 0;

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-zinc-900 sm:text-2xl">
            Usage Quotas &amp; Plans
          </h1>
          <p className="mt-1 text-sm text-zinc-500">
            Monitor monthly AI token consumption, workflow executions, and
            knowledge-base storage limits.
          </p>
        </div>

        {workspaces.length > 0 && (
          <Select
            value={activeWorkspaceId}
            onChange={(e) => dispatch(setActiveWorkspaceId(e.target.value))}
            className="w-52"
            aria-label="Workspace selector"
          >
            {workspaces.map((ws) => (
              <option key={ws.id} value={ws.id}>
                {ws.name}
              </option>
            ))}
          </Select>
        )}
      </div>

      {loading && !data ? (
        <div className="flex justify-center py-12">
          <Loader label="Loading usage metrics..." />
        </div>
      ) : data ? (
        <>
          <div className="grid gap-4 md:grid-cols-3">
            <QuotaBar
              label="Monthly AI Tokens"
              used={data.usage.monthlyTokens}
              limit={data.limits.monthlyTokens}
              unit="tokens"
              icon={Cpu}
            />
            <QuotaBar
              label="Monthly Workflow Runs"
              used={data.usage.monthlyWorkflowRuns}
              limit={data.limits.monthlyWorkflowRuns}
              unit="runs"
              icon={Workflow}
            />
            <QuotaBar
              label="Document Storage"
              used={storageMb}
              limit={data.limits.storageMb}
              unit="MB"
              icon={Database}
            />
          </div>

          {data.modelBreakdown.length > 0 && (
            <Card>
              <CardHeader>
                <CardTitle className="text-base">
                  Model Usage Breakdown (This Month)
                </CardTitle>
                <CardDescription>
                  Total AI requests: {data.usage.aiRequests.toLocaleString()} ·
                  Prompt: {data.usage.promptTokens.toLocaleString()} ·
                  Completion: {data.usage.completionTokens.toLocaleString()}
                </CardDescription>
              </CardHeader>
              <CardContent>
                <div className="overflow-x-auto rounded-lg border border-zinc-200">
                  <table className="w-full text-left text-sm">
                    <thead className="border-b border-zinc-200 bg-zinc-50 text-xs uppercase text-zinc-500">
                      <tr>
                        <th className="px-4 py-2">Provider</th>
                        <th className="px-4 py-2">Model</th>
                        <th className="px-4 py-2">Requests</th>
                        <th className="px-4 py-2 text-right">Total Tokens</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-zinc-200">
                      {data.modelBreakdown.map((row) => (
                        <tr key={`${row.provider}:${row.model}`}>
                          <td className="px-4 py-2 capitalize text-zinc-700">
                            {row.provider}
                          </td>
                          <td className="px-4 py-2 font-mono text-xs text-zinc-900">
                            {row.model}
                          </td>
                          <td className="px-4 py-2 text-zinc-600">
                            {row.requests.toLocaleString()}
                          </td>
                          <td className="px-4 py-2 text-right font-medium text-zinc-900">
                            {row.totalTokens.toLocaleString()}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </CardContent>
            </Card>
          )}

          <div>
            <h2 className="mb-3 flex items-center gap-2 text-base font-semibold text-zinc-900">
              <CreditCard className="h-4 w-4 text-zinc-500" />
              Workspace Plans
            </h2>
            <div className="grid gap-4 md:grid-cols-3">
              {(Object.keys(WORKSPACE_PLANS) as WorkspacePlanId[]).map(
                (planKey) => {
                  const plan = WORKSPACE_PLANS[planKey];
                  const isCurrent = data.workspace.plan === plan.id;
                  return (
                    <Card
                      key={plan.id}
                      className={
                        isCurrent ? "border-zinc-900 ring-1 ring-zinc-900" : ""
                      }
                    >
                      <CardHeader>
                        <div className="flex items-center justify-between">
                          <CardTitle className="text-base">
                            {plan.name}
                          </CardTitle>
                          {isCurrent && (
                            <Badge variant="info">Current Plan</Badge>
                          )}
                        </div>
                        <p className="text-xl font-semibold text-zinc-900">
                          {plan.priceLabel}
                        </p>
                        <CardDescription>{plan.description}</CardDescription>
                      </CardHeader>
                      <CardContent className="space-y-4">
                        <ul className="space-y-2 text-xs text-zinc-600">
                          {plan.features.map((feat) => (
                            <li key={feat} className="flex items-center gap-2">
                              <Check className="h-3.5 w-3.5 shrink-0 text-emerald-600" />
                              <span>{feat}</span>
                            </li>
                          ))}
                        </ul>
                        <Button
                          type="button"
                          variant={isCurrent ? "outline" : "default"}
                          className="w-full"
                          disabled={isCurrent || updatingPlan}
                          onClick={() => void handleSelectPlan(plan.id)}
                        >
                          {isCurrent
                            ? "Active Plan"
                            : `Switch to ${plan.name}`}
                        </Button>
                      </CardContent>
                    </Card>
                  );
                },
              )}
            </div>
          </div>
        </>
      ) : (
        <p className="text-sm text-zinc-500">
          No workspace usage metrics available.
        </p>
      )}
    </div>
  );
}
