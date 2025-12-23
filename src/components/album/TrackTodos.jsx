import React, { useState } from "react";
import { base44 } from "@/api/base44Client";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Plus, Edit, Trash2, MoreVertical, ListChecks, Sparkles, Loader2 } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { DragDropContext, Droppable, Draggable } from "@hello-pangea/dnd";
import { cn } from "@/lib/utils";
import { toast } from "sonner";
import { useTrackAccess } from "./useTrackAccess";

export default function TrackTodos({ projectId, tracks, bandMembers, artistId }) {
  const queryClient = useQueryClient();
  const { accessibleTracks, hasFullAccess } = useTrackAccess(projectId, artistId, tracks);
  const [isTaskDialogOpen, setIsTaskDialogOpen] = useState(false);
  const [editingChecklistId, setEditingChecklistId] = useState(null);
  const [editingItemIndex, setEditingItemIndex] = useState(null);
  const [isGeneratingChecklist, setIsGeneratingChecklist] = useState(false);
  const [selectedTrack, setSelectedTrack] = useState(null);
  const [taskFormData, setTaskFormData] = useState({
    title: "",
    description: "",
    status: "NOT_STARTED",
    priority: "MEDIUM",
    due_date: "",
    assigned_to_name: ""
  });

  const { data: checklists = [] } = useQuery({
    queryKey: ["checklists", projectId],
    queryFn: () => base44.entities.AppliedChecklist.filter({ project_id: projectId }),
    enabled: !!projectId,
  });

  const updateChecklistMutation = useMutation({
    mutationFn: ({ id, data }) => base44.entities.AppliedChecklist.update(id, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["checklists"] });
    },
  });

  const createChecklistMutation = useMutation({
    mutationFn: (data) => base44.entities.AppliedChecklist.create(data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["checklists"] });
      toast.success("Checklist created");
    },
  });

  const generateAIChecklist = async (track) => {
    setIsGeneratingChecklist(true);
    setSelectedTrack(track);
    try {
      const response = await base44.integrations.Core.InvokeLLM({
        prompt: `Generate a checklist for completing a music track titled "${track.title}" which is currently in ${track.status} status. Generate 8-12 specific, actionable tasks for recording, mixing, mastering, and finalizing this track.`,
        response_json_schema: {
          type: "object",
          properties: {
            items: {
              type: "array",
              items: {
                type: "object",
                properties: {
                  label: { type: "string" }
                }
              }
            }
          }
        }
      });

      if (response.items) {
        const checklistItems = response.items.map(item => ({
          title: item.label,
          description: "",
          is_done: false,
          status: "NOT_STARTED",
          priority: "MEDIUM"
        }));

        await createChecklistMutation.mutateAsync({
          project_id: projectId,
          template_name: `${track.title} - Checklist`,
          items: checklistItems,
          metadata: { track_id: track.id }
        });
      }
    } catch (error) {
      toast.error("Failed to generate checklist");
    } finally {
      setIsGeneratingChecklist(false);
      setSelectedTrack(null);
    }
  };

  const toggleChecklistItem = async (checklist, itemIndex) => {
    const newItems = [...checklist.items];
    const wasCompleted = newItems[itemIndex].is_done;
    newItems[itemIndex] = {
      ...newItems[itemIndex],
      is_done: !newItems[itemIndex].is_done
    };
    
    await updateChecklistMutation.mutateAsync({
      id: checklist.id,
      data: { ...checklist, items: newItems }
    });

    // If task was just completed, notify dependent tasks
    if (!wasCompleted && newItems[itemIndex].is_done) {
      try {
        await base44.functions.invoke('notifyDependentTasks', {
          checklistId: checklist.id,
          completedItemIndex: itemIndex
        });
      } catch (error) {
        console.error('Failed to notify dependent tasks:', error);
      }
    }
  };

  const handleEditChecklistItem = (checklist, itemIndex) => {
    const item = checklist.items[itemIndex];
    setTaskFormData({
      title: item.title || "",
      description: item.description || "",
      status: item.status || "NOT_STARTED",
      priority: item.priority || "MEDIUM",
      due_date: item.due_date || "",
      assigned_to_name: item.assigned_to_name || ""
    });
    setEditingChecklistId(checklist.id);
    setEditingItemIndex(itemIndex);
    setIsTaskDialogOpen(true);
  };

  const handleAddToChecklist = (checklist) => {
    setEditingChecklistId(checklist.id);
    setEditingItemIndex(null);
    setTaskFormData({
      title: "",
      description: "",
      status: "NOT_STARTED",
      priority: "MEDIUM",
      due_date: "",
      assigned_to_name: ""
    });
    setIsTaskDialogOpen(true);
  };

  const deleteChecklistItem = (checklist, itemIndex) => {
    const newItems = checklist.items.filter((_, i) => i !== itemIndex);
    updateChecklistMutation.mutate({
      id: checklist.id,
      data: { ...checklist, items: newItems }
    });
  };

  const handleTaskSubmit = () => {
    const checklist = checklists.find(c => c.id === editingChecklistId);
    const newItems = [...checklist.items];
    
    if (editingItemIndex !== null) {
      newItems[editingItemIndex] = {
        ...newItems[editingItemIndex],
        ...taskFormData
      };
    } else {
      newItems.push({
        ...taskFormData,
        is_done: false
      });
    }
    
    updateChecklistMutation.mutate({
      id: editingChecklistId,
      data: { ...checklist, items: newItems }
    });
    
    setIsTaskDialogOpen(false);
    setEditingChecklistId(null);
    setEditingItemIndex(null);
  };

  const handleDragEnd = (result, checklistId) => {
    if (!result.destination) return;

    const checklist = checklists.find(c => c.id === checklistId);
    const items = Array.from(checklist.items);
    const [reordered] = items.splice(result.source.index, 1);
    items.splice(result.destination.index, 0, reordered);

    updateChecklistMutation.mutate({
      id: checklistId,
      data: { ...checklist, items }
    });
  };

  return (
    <div className="space-y-6">
      {accessibleTracks.map((track) => {
        const trackChecklists = checklists.filter(c => c.metadata?.track_id === track.id);
        const totalItems = trackChecklists.reduce((sum, c) => sum + (c.items?.length || 0), 0);
        const completedItems = trackChecklists.reduce((sum, c) => sum + (c.items?.filter(i => i.is_done).length || 0), 0);
        const progress = totalItems > 0 ? (completedItems / totalItems) * 100 : 0;

        return (
          <Card key={track.id} className="bg-zinc-900/50 border-zinc-800">
            <CardHeader className="pb-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <div className="flex items-center justify-center w-8 h-8 rounded-full bg-amber-500/20 text-amber-500 text-sm font-bold">
                    {track.track_number}
                  </div>
                  <div>
                    <CardTitle className="text-lg text-white">{track.title}</CardTitle>
                    <p className="text-xs text-zinc-500 mt-1">{completedItems}/{totalItems} tasks completed</p>
                  </div>
                </div>
                <Button
                  onClick={() => generateAIChecklist(track)}
                  disabled={isGeneratingChecklist && selectedTrack?.id === track.id}
                  size="sm"
                  variant="outline"
                  className="border-amber-500/30 text-amber-400 hover:bg-amber-500/10"
                >
                  {isGeneratingChecklist && selectedTrack?.id === track.id ? (
                    <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                  ) : (
                    <Sparkles className="h-4 w-4 mr-2" />
                  )}
                  Generate
                </Button>
              </div>
              <Progress value={progress} className="h-1.5 bg-zinc-800 mt-3" />
            </CardHeader>
            <CardContent className="space-y-4">
              {trackChecklists.length === 0 ? (
                <div className="text-center py-8">
                  <ListChecks className="h-10 w-10 text-zinc-700 mx-auto mb-2" />
                  <p className="text-zinc-500 text-sm">No checklists for this track</p>
                </div>
              ) : (
                trackChecklists.map((checklist) => {
                  const completed = checklist.items?.filter(i => i.is_done).length || 0;
                  const total = checklist.items?.length || 0;

                  return (
                    <div key={checklist.id} className="space-y-2">
                      <div className="flex items-center justify-between">
                        <h4 className="font-medium text-white text-sm">{checklist.template_name}</h4>
                        <Button
                          onClick={() => handleAddToChecklist(checklist)}
                          size="sm"
                          variant="ghost"
                          className="text-zinc-400 hover:text-white h-7"
                        >
                          <Plus className="h-3 w-3" />
                        </Button>
                      </div>
                      <DragDropContext onDragEnd={(result) => handleDragEnd(result, checklist.id)}>
                        <Droppable droppableId={checklist.id}>
                          {(provided) => (
                            <div {...provided.droppableProps} ref={provided.innerRef} className="space-y-1">
                              {checklist.items?.map((item, index) => (
                                <Draggable key={index} draggableId={`${checklist.id}-${index}`} index={index}>
                                  {(provided) => (
                                    <div
                                      ref={provided.innerRef}
                                      {...provided.draggableProps}
                                      {...provided.dragHandleProps}
                                      className="flex items-start gap-2 p-2 rounded-lg hover:bg-zinc-800/50 border border-transparent hover:border-zinc-700"
                                    >
                                      <Checkbox
                                        checked={item.is_done}
                                        onCheckedChange={() => toggleChecklistItem(checklist, index)}
                                        className="border-zinc-600 data-[state=checked]:bg-amber-500 data-[state=checked]:border-amber-500 mt-0.5"
                                      />
                                      <div className="flex-1 min-w-0">
                                        <p className={cn(
                                          "text-sm",
                                          item.is_done ? "text-zinc-500 line-through" : "text-zinc-300"
                                        )}>
                                          {item.title}
                                        </p>
                                      </div>
                                      <DropdownMenu>
                                        <DropdownMenuTrigger asChild>
                                          <Button variant="ghost" size="icon" className="text-zinc-500 hover:text-white h-6 w-6">
                                            <MoreVertical className="h-3 w-3" />
                                          </Button>
                                        </DropdownMenuTrigger>
                                        <DropdownMenuContent className="bg-zinc-900 border-zinc-800">
                                          <DropdownMenuItem
                                            onClick={() => handleEditChecklistItem(checklist, index)}
                                            className="text-zinc-300 hover:text-white hover:bg-zinc-800"
                                          >
                                            <Edit className="h-4 w-4 mr-2" />
                                            Edit
                                          </DropdownMenuItem>
                                          <DropdownMenuItem
                                            onClick={() => deleteChecklistItem(checklist, index)}
                                            className="text-red-400 hover:text-red-300 hover:bg-zinc-800"
                                          >
                                            <Trash2 className="h-4 w-4 mr-2" />
                                            Delete
                                          </DropdownMenuItem>
                                        </DropdownMenuContent>
                                      </DropdownMenu>
                                    </div>
                                  )}
                                </Draggable>
                              ))}
                              {provided.placeholder}
                            </div>
                          )}
                        </Droppable>
                      </DragDropContext>
                    </div>
                  );
                })
              )}
            </CardContent>
          </Card>
        );
      })}

      <Dialog open={isTaskDialogOpen} onOpenChange={(open) => {
        if (!open) {
          setIsTaskDialogOpen(false);
          setEditingChecklistId(null);
          setEditingItemIndex(null);
        }
      }}>
        <DialogContent className="bg-zinc-900 border-zinc-800 text-white">
          <DialogHeader>
            <DialogTitle>{editingItemIndex !== null ? "Edit Task" : "Add Task"}</DialogTitle>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <div className="space-y-2">
              <Label className="text-zinc-400">Title *</Label>
              <Input
                value={taskFormData.title}
                onChange={(e) => setTaskFormData({ ...taskFormData, title: e.target.value })}
                placeholder="Task title"
                className="bg-zinc-800 border-zinc-700 text-white"
              />
            </div>
            <div className="space-y-2">
              <Label className="text-zinc-400">Description</Label>
              <Textarea
                value={taskFormData.description}
                onChange={(e) => setTaskFormData({ ...taskFormData, description: e.target.value })}
                placeholder="Task details..."
                className="bg-zinc-800 border-zinc-700 text-white"
              />
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label className="text-zinc-400">Status</Label>
                <Select
                  value={taskFormData.status}
                  onValueChange={(value) => setTaskFormData({ ...taskFormData, status: value })}
                >
                  <SelectTrigger className="bg-zinc-800 border-zinc-700 text-white">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent className="bg-zinc-800 border-zinc-700">
                    <SelectItem value="NOT_STARTED" className="text-zinc-300">Not Started</SelectItem>
                    <SelectItem value="IN_PROGRESS" className="text-zinc-300">In Progress</SelectItem>
                    <SelectItem value="BLOCKED" className="text-zinc-300">Blocked</SelectItem>
                    <SelectItem value="DONE" className="text-zinc-300">Done</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label className="text-zinc-400">Priority</Label>
                <Select
                  value={taskFormData.priority}
                  onValueChange={(value) => setTaskFormData({ ...taskFormData, priority: value })}
                >
                  <SelectTrigger className="bg-zinc-800 border-zinc-700 text-white">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent className="bg-zinc-800 border-zinc-700">
                    <SelectItem value="LOW" className="text-zinc-300">Low</SelectItem>
                    <SelectItem value="MEDIUM" className="text-zinc-300">Medium</SelectItem>
                    <SelectItem value="HIGH" className="text-zinc-300">High</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label className="text-zinc-400">Assigned To</Label>
                <Select
                  value={taskFormData.assigned_to_name}
                  onValueChange={(value) => setTaskFormData({ ...taskFormData, assigned_to_name: value })}
                >
                  <SelectTrigger className="bg-zinc-800 border-zinc-700 text-white">
                    <SelectValue placeholder="Select member" />
                  </SelectTrigger>
                  <SelectContent className="bg-zinc-800 border-zinc-700">
                    <SelectItem value={null} className="text-zinc-300">Unassigned</SelectItem>
                    {bandMembers.filter(m => m.artist_id === artistId).map((member) => (
                      <SelectItem key={member.id} value={member.name} className="text-zinc-300">
                        {member.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label className="text-zinc-400">Due Date</Label>
                <Input
                  type="date"
                  value={taskFormData.due_date}
                  onChange={(e) => setTaskFormData({ ...taskFormData, due_date: e.target.value })}
                  className="bg-zinc-800 border-zinc-700 text-white"
                />
              </div>
            </div>
          </div>
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => setIsTaskDialogOpen(false)}
              className="border-zinc-700 text-zinc-400 hover:text-white"
            >
              Cancel
            </Button>
            <Button
              onClick={handleTaskSubmit}
              disabled={!taskFormData.title}
              className="bg-amber-500 hover:bg-amber-600 text-black"
            >
              {editingItemIndex !== null ? "Save Changes" : "Add Task"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}