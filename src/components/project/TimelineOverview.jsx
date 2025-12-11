import React from "react";
import { Card, CardContent } from "@/components/ui/card";
import { format, parseISO } from "date-fns";
import { Calendar } from "lucide-react";
import { cn } from "@/lib/utils";

export default function TimelineOverview({ checklists }) {
  const allTasks = checklists.flatMap((checklist) =>
    (checklist.items || [])
      .filter((item) => item.due_date)
      .map((item) => ({
        ...item,
        checklistName: checklist.template_name
      }))
  );

  const sortedTasks = allTasks.sort((a, b) => 
    new Date(a.due_date) - new Date(b.due_date)
  );

  if (sortedTasks.length === 0) {
    return (
      <Card className="bg-zinc-900/50 border-zinc-800">
        <CardContent className="py-8 text-center text-zinc-500 text-sm">
          No tasks with due dates yet
        </CardContent>
      </Card>
    );
  }

  const earliestDate = new Date(sortedTasks[0].due_date);
  const latestDate = new Date(sortedTasks[sortedTasks.length - 1].due_date);
  const totalDays = Math.max((latestDate - earliestDate) / (1000 * 60 * 60 * 24), 1);

  const getStatusColor = (status) => {
    if (status === "DONE") return "bg-green-500";
    if (status === "IN_PROGRESS") return "bg-blue-500";
    if (status === "BLOCKED") return "bg-red-500";
    return "bg-zinc-500";
  };

  return (
    <Card className="bg-zinc-900/50 border-zinc-800">
      <CardContent className="p-4">
        <div className="space-y-2">
          {sortedTasks.map((task, index) => {
            const taskDate = new Date(task.due_date);
            const daysFromStart = (taskDate - earliestDate) / (1000 * 60 * 60 * 24);
            const position = (daysFromStart / totalDays) * 100;

            return (
              <div key={index} className="relative">
                <div className="flex items-center gap-3">
                  <div className="flex-1">
                    <div className="relative h-8 bg-zinc-800 rounded-lg overflow-hidden">
                      <div
                        className={cn(
                          "absolute top-0 h-full rounded-lg flex items-center px-3",
                          getStatusColor(task.status)
                        )}
                        style={{ 
                          left: `${position}%`,
                          width: `${Math.max(100 - position, 15)}%`
                        }}
                      >
                        <span className="text-xs font-medium text-white truncate">
                          {task.title}
                        </span>
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center gap-2 text-xs text-zinc-500 w-32">
                    <Calendar className="h-3 w-3" />
                    {format(parseISO(task.due_date), "MMM d")}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
        <div className="flex justify-between mt-4 pt-3 border-t border-zinc-800 text-xs text-zinc-500">
          <span>{format(earliestDate, "MMM d, yyyy")}</span>
          <span>{format(latestDate, "MMM d, yyyy")}</span>
        </div>
      </CardContent>
    </Card>
  );
}