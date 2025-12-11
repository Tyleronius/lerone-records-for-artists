import React from "react";
import { format, differenceInDays, addDays } from "date-fns";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";

export default function GanttChart({ checklists }) {
  const allItems = checklists.flatMap(checklist => 
    checklist.items
      ?.filter(item => item.due_date)
      .map(item => ({
        ...item,
        checklistName: checklist.template_name
      })) || []
  );

  if (allItems.length === 0) {
    return (
      <Card className="bg-zinc-900/50 border-zinc-800">
        <CardContent className="flex flex-col items-center justify-center py-12">
          <p className="text-zinc-500">No tasks with due dates to display</p>
        </CardContent>
      </Card>
    );
  }

  allItems.sort((a, b) => new Date(a.due_date) - new Date(b.due_date));

  const earliestDate = new Date(allItems[0].due_date);
  const latestDate = new Date(allItems[allItems.length - 1].due_date);
  const totalDays = differenceInDays(latestDate, earliestDate) + 1;
  const weeks = Math.ceil(totalDays / 7);

  const getStatusColor = (status) => {
    const colors = {
      NOT_STARTED: "bg-zinc-600",
      IN_PROGRESS: "bg-blue-500",
      BLOCKED: "bg-red-500",
      DONE: "bg-green-500",
    };
    return colors[status] || colors.NOT_STARTED;
  };

  return (
    <Card className="bg-zinc-900/50 border-zinc-800 overflow-hidden">
      <CardHeader>
        <CardTitle className="text-white">Timeline View</CardTitle>
        <p className="text-sm text-zinc-500">
          {format(earliestDate, "MMM d")} - {format(latestDate, "MMM d, yyyy")}
        </p>
      </CardHeader>
      <CardContent className="overflow-x-auto">
        <div className="min-w-[800px]">
          {/* Timeline Header */}
          <div className="flex border-b border-zinc-800 pb-2 mb-4">
            <div className="w-48 shrink-0" />
            <div className="flex-1 flex">
              {Array.from({ length: weeks }).map((_, i) => {
                const weekStart = addDays(earliestDate, i * 7);
                return (
                  <div key={i} className="flex-1 text-center text-xs text-zinc-500">
                    {format(weekStart, "MMM d")}
                  </div>
                );
              })}
            </div>
          </div>

          {/* Tasks */}
          <div className="space-y-2">
            {allItems.map((item, index) => {
              const taskDate = new Date(item.due_date);
              const daysFromStart = differenceInDays(taskDate, earliestDate);
              const position = (daysFromStart / totalDays) * 100;

              return (
                <div key={index} className="flex items-center">
                  <div className="w-48 shrink-0 pr-4">
                    <p className="text-sm text-zinc-300 truncate">{item.title}</p>
                    <p className="text-xs text-zinc-600 truncate">{item.checklistName}</p>
                  </div>
                  <div className="flex-1 relative h-8 bg-zinc-800/30 rounded">
                    <div
                      className={cn(
                        "absolute top-1 bottom-1 rounded px-2 flex items-center",
                        getStatusColor(item.status),
                        item.is_done && "opacity-50"
                      )}
                      style={{
                        left: `${position}%`,
                        width: "8px",
                        minWidth: "8px"
                      }}
                    />
                  </div>
                  <div className="w-20 shrink-0 pl-2 text-xs text-zinc-500">
                    {format(taskDate, "MMM d")}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </CardContent>
    </Card>
  );
}