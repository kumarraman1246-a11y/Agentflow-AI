import type { Metadata } from "next";
import { CustomerDetailView } from "@/modules/customers/components/customer-detail-view";

export const metadata: Metadata = {
  title: "Customer Details",
};

export default async function CustomerDetailPage({
  params,
}: {
  params: Promise<{ customerId: string }>;
}) {
  const { customerId } = await params;
  return <CustomerDetailView customerId={customerId} />;
}
