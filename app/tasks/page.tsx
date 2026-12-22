import type { Metadata } from "next";
import { TasksDashboard } from "@/modules/tasks/components/tasks-dashboard";

export const metadata: Metadata = {
  title: "Tasks",
};

export default function TasksPage() {
  return <TasksDashboard />;
}
