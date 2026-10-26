import { memo } from "react";
import type { Task } from "../../types";
import { TaskReportsAnalytics } from "./TaskReportsAnalytics";

interface TaskReportsViewProps {
  tasks: Task[];
  onSelectTask?: (task: Task) => void;
}

export const TaskReportsView = memo(function TaskReportsView({
  tasks,
}: TaskReportsViewProps) {
  return (
    <div className="space-y-4">
      <TaskReportsAnalytics tasks={tasks} />
    </div>
  );
});
