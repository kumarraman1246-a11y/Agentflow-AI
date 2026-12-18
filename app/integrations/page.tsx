import { Suspense } from "react";
import { Loader } from "@/components/ui/loader";
import { IntegrationsDashboard } from "@/modules/integrations/components/integrations-dashboard";

async function IntegrationsWithParams({
  searchParams,
}: {
  searchParams: Promise<{ error?: string; connected?: string }>;
}) {
  const params = await searchParams;

  return (
    <IntegrationsDashboard
      initialQueryError={params.error}
      initialConnectedProvider={params.connected}
    />
  );
}

export default function IntegrationsPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string; connected?: string }>;
}) {
  return (
    <Suspense fallback={<Loader centered size="lg" label="Loading integrations" />}>
      <IntegrationsWithParams searchParams={searchParams} />
    </Suspense>
  );
}
