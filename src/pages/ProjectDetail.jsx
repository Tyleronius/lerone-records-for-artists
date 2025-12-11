import React, { useState, useEffect } from "react";
import { Link } from "react-router-dom";
import { createPageUrl } from "@/utils";
import { base44 } from "@/api/base44Client";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { format } from "date-fns";
import {
  ArrowLeft,
  Plus,
  CheckCircle2,
  Circle,
  Clock,
  AlertTriangle,
  MoreVertical,
  Edit,
  Trash2,
  Calendar,
  FileText,
  MessageSquare,
  Upload,
  ListChecks,
  Sparkles,
  Loader2,
  ExternalLink,
  Users
} from "lucide-react";
import MediaPlayer from "@/components/MediaPlayer";
import CommentSection from "@/components/CommentSection";
import ActivityFeed from "@/components/ActivityFeed";
import GanttChart from "@/components/GanttChart";
import ProjectNotes from "@/components/ProjectNotes";
import ProjectChat from "@/components/ProjectChat";
import CollaboratorManager from "@/components/project/CollaboratorManager";
import PRORegistrationHelper from "@/components/project/PRORegistrationHelper";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { cn } from "@/lib/utils";

const TASK_STATUSES = ["NOT_STARTED", "IN_PROGRESS", "BLOCKED", "DONE"];

export default function ProjectDetail() {
  const urlParams = new URLSearchParams(window.location.search);
  const projectId = urlParams.get("id");
  
  const [isTaskDialogOpen, setIsTaskDialogOpen] = useState(false);
  const [editingTask, setEditingTask] = useState(null);
  const [editingChecklistId, setEditingChecklistId] = useState(null);
  const [editingItemIndex, setEditingItemIndex] = useState(null);
  const [isGeneratingChecklist, setIsGeneratingChecklist] = useState(false);
  const [isUploadingFile, setIsUploadingFile] = useState(false);
  const [fileCategory, setFileCategory] = useState("DEMO");
  const [fileVersion, setFileVersion] = useState("");
  const [fileNotes, setFileNotes] = useState("");
  const [taskFormData, setTaskFormData] = useState({
    title: "",
    description: "",
    status: "NOT_STARTED",
    priority: "MEDIUM",
    due_date: "",
    assigned_to_name: "",
    depends_on: []
  });

  const queryClient = useQueryClient();

  const { data: project, isLoading: projectLoading } = useQuery({
    queryKey: ["project", projectId],
    queryFn: () => base44.entities.Project.filter({ id: projectId }),
    select: (data) => data[0],
    enabled: !!projectId,
  });

  const { data: artist } = useQuery({
    queryKey: ["artist", project?.artist_id],
    queryFn: () => base44.entities.Artist.filter({ id: project.artist_id }),
    select: (data) => data[0],
    enabled: !!project?.artist_id,
  });

  const { data: tasks = [] } = useQuery({
    queryKey: ["tasks", projectId],
    queryFn: () => base44.entities.Task.filter({ project_id: projectId }),
    enabled: !!projectId,
  });

  const { data: checklists = [] } = useQuery({
    queryKey: ["checklists", projectId],
    queryFn: () => base44.entities.AppliedChecklist.filter({ project_id: projectId }),
    enabled: !!projectId,
  });

  const { data: bandMembers = [] } = useQuery({
    queryKey: ["bandMembers"],
    queryFn: () => base44.entities.BandMember.list(),
  });

  const { data: events = [] } = useQuery({
    queryKey: ["events", projectId],
    queryFn: () => base44.entities.CalendarEvent.filter({ related_project_id: projectId }),
    enabled: !!projectId,
  });

  const { data: files = [] } = useQuery({
    queryKey: ["files", projectId],
    queryFn: () => base44.entities.FileAsset.filter({ project_id: projectId }),
    enabled: !!projectId,
    refetchInterval: 10000, // Auto-refresh for collaboration
  });

  const [selectedFile, setSelectedFile] = useState(null);
  const [showComments, setShowComments] = useState(null);

  const { data: templates = [] } = useQuery({
    queryKey: ["checklistTemplates"],
    queryFn: () => base44.entities.ChecklistTemplate.list(),
  });

  const createTaskMutation = useMutation({
    mutationFn: async (data) => {
      const user = await base44.auth.me();
      const task = await base44.entities.Task.create({
        ...data,
        project_id: projectId,
        artist_id: project?.artist_id
      });
      
      // Log activity
      await base44.entities.Activity.create({
        project_id: projectId,
        user_id: user.id,
        user_name: user.full_name || user.email,
        action_type: "task_created",
        description: `${user.full_name || "Someone"} created task: ${data.title}`,
        related_entity_id: task.id
      });

      return task;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["tasks", projectId] });
      queryClient.invalidateQueries({ queryKey: ["activities", projectId] });
      setIsTaskDialogOpen(false);
      resetTaskForm();
    },
  });

  const updateTaskMutation = useMutation({
    mutationFn: async ({ id, data }) => {
      const user = await base44.auth.me();
      const task = await base44.entities.Task.update(id, data);
      
      // Log activity for completion
      if (data.status === "DONE") {
        await base44.entities.Activity.create({
          project_id: projectId,
          user_id: user.id,
          user_name: user.full_name || user.email,
          action_type: "task_completed",
          description: `${user.full_name || "Someone"} completed: ${data.title}`,
          related_entity_id: id
        });
      }

      return task;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["tasks", projectId] });
      queryClient.invalidateQueries({ queryKey: ["activities", projectId] });
      setEditingTask(null);
      resetTaskForm();
    },
  });

  const deleteTaskMutation = useMutation({
    mutationFn: (id) => base44.entities.Task.delete(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["tasks", projectId] });
    },
  });

  const updateChecklistMutation = useMutation({
    mutationFn: ({ id, data }) => base44.entities.AppliedChecklist.update(id, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["checklists", projectId] });
    },
  });

  const createChecklistMutation = useMutation({
    mutationFn: (data) => base44.entities.AppliedChecklist.create(data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["checklists", projectId] });
    },
  });

  const createFileMutation = useMutation({
    mutationFn: async (data) => {
      const user = await base44.auth.me();
      const file = await base44.entities.FileAsset.create(data);
      
      // Log activity
      await base44.entities.Activity.create({
        project_id: projectId,
        user_id: user.id,
        user_name: user.full_name || user.email,
        action_type: "file_uploaded",
        description: `${user.full_name || "Someone"} uploaded: ${data.file_name}`,
        related_entity_id: file.id
      });

      return file;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["files", projectId] });
      queryClient.invalidateQueries({ queryKey: ["activities", projectId] });
    },
  });

  const handleFileUpload = async (e) => {
    const uploadedFiles = Array.from(e.target.files);
    if (uploadedFiles.length === 0) return;

    setIsUploadingFile(true);
    try {
      const user = await base44.auth.me();
      for (const file of uploadedFiles) {
        const { file_url } = await base44.integrations.Core.UploadFile({ file });
        await createFileMutation.mutateAsync({
          project_id: projectId,
          artist_id: project?.artist_id,
          uploaded_by_user_id: user.id,
          uploaded_by_name: user.full_name || user.email,
          type: fileCategory,
          file_url,
          file_name: file.name,
          version_label: fileVersion || "v1",
          notes: fileNotes,
          file_size: file.size
        });
      }
      setFileVersion("");
      setFileNotes("");
    } catch (error) {
      console.error("Error uploading:", error);
    } finally {
      setIsUploadingFile(false);
    }
  };

  const resetTaskForm = () => {
    setTaskFormData({
      title: "",
      description: "",
      status: "NOT_STARTED",
      priority: "MEDIUM",
      due_date: "",
      assigned_to_name: "",
      depends_on: []
    });
  };

  const handleEditTask = (task) => {
    setTaskFormData({
      title: task.title || "",
      description: task.description || "",
      status: task.status || "NOT_STARTED",
      priority: task.priority || "MEDIUM",
      due_date: task.due_date || "",
      assigned_to_name: task.assigned_to_name || ""
    });
    setEditingTask(task);
    setIsTaskDialogOpen(true);
  };

  const handleTaskSubmit = () => {
    if (editingChecklistId !== null) {
      // Update checklist item
      const checklist = checklists.find(c => c.id === editingChecklistId);
      const newItems = [...checklist.items];
      
      if (editingItemIndex !== null) {
        // Edit existing item
        newItems[editingItemIndex] = {
          ...newItems[editingItemIndex],
          title: taskFormData.title,
          description: taskFormData.description,
          status: taskFormData.status,
          priority: taskFormData.priority,
          due_date: taskFormData.due_date,
          assigned_to_name: taskFormData.assigned_to_name,
          depends_on: taskFormData.depends_on
        };
      } else {
        // Add new item
        newItems.push({
          title: taskFormData.title,
          description: taskFormData.description,
          status: taskFormData.status,
          priority: taskFormData.priority,
          due_date: taskFormData.due_date,
          assigned_to_name: taskFormData.assigned_to_name,
          depends_on: taskFormData.depends_on,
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
      resetTaskForm();
    } else if (editingTask) {
      updateTaskMutation.mutate({ id: editingTask.id, data: taskFormData });
    } else {
      createTaskMutation.mutate(taskFormData);
    }
  };

  const toggleTaskStatus = (task) => {
    const newStatus = task.status === "DONE" ? "NOT_STARTED" : "DONE";
    updateTaskMutation.mutate({ id: task.id, data: { ...task, status: newStatus } });
  };

  const toggleChecklistItem = (checklist, itemIndex) => {
    const newItems = [...checklist.items];
    newItems[itemIndex] = {
      ...newItems[itemIndex],
      is_done: !newItems[itemIndex].is_done
    };
    updateChecklistMutation.mutate({
      id: checklist.id,
      data: { ...checklist, items: newItems }
    });
  };

  const deleteChecklistItem = (checklist, itemIndex) => {
    const newItems = checklist.items.filter((_, i) => i !== itemIndex);
    updateChecklistMutation.mutate({
      id: checklist.id,
      data: { ...checklist, items: newItems }
    });
  };

  const handleEditChecklistItem = (checklist, itemIndex) => {
    const item = checklist.items[itemIndex];
    setTaskFormData({
      title: item.title || "",
      description: item.description || "",
      status: item.status || "NOT_STARTED",
      priority: item.priority || "MEDIUM",
      due_date: item.due_date || "",
      assigned_to_name: item.assigned_to_name || "",
      depends_on: item.depends_on || []
    });
    setEditingChecklistId(checklist.id);
    setEditingItemIndex(itemIndex);
    setIsTaskDialogOpen(true);
  };

  const handleAddToChecklist = (checklist) => {
    setEditingChecklistId(checklist.id);
    setEditingItemIndex(null);
    resetTaskForm();
    setIsTaskDialogOpen(true);
  };

  const applyTemplate = async (template) => {
    const items = template.items.map(item => ({
      title: item.label,
      description: "",
      is_done: false,
      assigned_to_name: "",
      due_date: "",
      status: "NOT_STARTED",
      priority: "MEDIUM"
    }));
    
    await createChecklistMutation.mutateAsync({
      project_id: projectId,
      template_id: template.id,
      template_name: template.name,
      items
    });
  };

  const generateAIChecklist = async () => {
    setIsGeneratingChecklist(true);
    try {
      const response = await base44.integrations.Core.InvokeLLM({
        prompt: `Generate a checklist for a ${project?.type} music project called "${project?.name}". 
        Description: ${project?.description || "No description provided"}
        
        Generate 8-12 specific, actionable checklist items that would help complete this project successfully.
        Focus on practical tasks like recording, mixing, marketing, release prep, etc.`,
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
          assigned_to_name: "",
          due_date: "",
          status: "NOT_STARTED",
          priority: "MEDIUM"
        }));

        await createChecklistMutation.mutateAsync({
          project_id: projectId,
          template_name: "AI Generated Checklist",
          items: checklistItems
        });
      }
    } catch (error) {
      console.error("Error generating checklist:", error);
    } finally {
      setIsGeneratingChecklist(false);
    }
  };

  const completedTasks = tasks.filter(t => t.status === "DONE").length;
  const taskProgress = tasks.length > 0 ? (completedTasks / tasks.length) * 100 : 0;

  const getStatusColor = (status) => {
    const colors = {
      NOT_STARTED: "text-zinc-400",
      IN_PROGRESS: "text-blue-400",
      BLOCKED: "text-red-400",
      DONE: "text-green-400",
    };
    return colors[status] || colors.NOT_STARTED;
  };

  const getPriorityColor = (priority) => {
    const colors = {
      HIGH: "bg-red-500/20 text-red-400 border-red-500/30",
      MEDIUM: "bg-amber-500/20 text-amber-400 border-amber-500/30",
      LOW: "bg-green-500/20 text-green-400 border-green-500/30",
    };
    return colors[priority] || colors.MEDIUM;
  };

  const getStatusIcon = (status) => {
    switch (status) {
      case "DONE":
        return <CheckCircle2 className="h-5 w-5 text-green-500" />;
      case "IN_PROGRESS":
        return <Clock className="h-5 w-5 text-blue-500" />;
      case "BLOCKED":
        return <AlertTriangle className="h-5 w-5 text-red-500" />;
      default:
        return <Circle className="h-5 w-5 text-zinc-500" />;
    }
  };

  if (projectLoading) {
    return (
      <div className="flex items-center justify-center min-h-96">
        <Loader2 className="h-8 w-8 animate-spin text-amber-500" />
      </div>
    );
  }

  if (!project) {
    return (
      <div className="text-center py-16">
        <h2 className="text-xl font-semibold text-white mb-2">Project not found</h2>
        <Link to={createPageUrl("Projects")}>
          <Button className="mt-4">Back to Projects</Button>
        </Link>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-start justify-between gap-4">
        <div className="flex items-start gap-4">
          <Link to={createPageUrl("Projects")}>
            <Button variant="ghost" size="icon" className="text-zinc-400 hover:text-white">
              <ArrowLeft className="h-5 w-5" />
            </Button>
          </Link>
          <div>
            <div className="flex items-center gap-3 mb-2">
              <h1 className="text-3xl font-bold text-white tracking-tight">{project.name}</h1>
              <Badge className={cn(
                "text-xs",
                project.status === "RELEASED" ? "bg-emerald-500/20 text-emerald-400" :
                project.status === "MIX" || project.status === "MASTER" ? "bg-amber-500/20 text-amber-400" :
                "bg-zinc-500/20 text-zinc-400"
              )}>
                {project.status}
              </Badge>
            </div>
            <p className="text-zinc-500">
              {artist?.stage_name || "No artist"} • {project.type}
              {project.due_date && ` • Due ${format(new Date(project.due_date), "MMM d, yyyy")}`}
            </p>
          </div>
        </div>
      </div>

      {/* Progress Card */}
      <Card className="bg-zinc-900/50 border-zinc-800">
        <CardContent className="p-6">
          <div className="flex items-center justify-between mb-4">
            <div>
              <p className="text-sm text-zinc-500">Project Progress</p>
              <p className="text-2xl font-bold text-white">{Math.round(taskProgress)}%</p>
            </div>
            <div className="text-right">
              <p className="text-sm text-zinc-500">Tasks Completed</p>
              <p className="text-2xl font-bold text-white">{completedTasks}/{tasks.length}</p>
            </div>
          </div>
          <Progress value={taskProgress} className="h-2 bg-zinc-800" />
        </CardContent>
      </Card>

      {/* Tabs */}
      <Tabs defaultValue="todos" className="space-y-6">
        <TabsList className="bg-zinc-900 border border-zinc-800 p-1 flex-wrap h-auto gap-1">
          <TabsTrigger value="todos" className="data-[state=active]:bg-amber-500 data-[state=active]:text-black">
            To-Do Lists ({checklists.length})
          </TabsTrigger>
          <TabsTrigger value="timeline" className="data-[state=active]:bg-amber-500 data-[state=active]:text-black">
            Timeline
          </TabsTrigger>
          <TabsTrigger value="notes" className="data-[state=active]:bg-amber-500 data-[state=active]:text-black">
            Notes
          </TabsTrigger>
          <TabsTrigger value="chat" className="data-[state=active]:bg-amber-500 data-[state=active]:text-black">
            Chat
          </TabsTrigger>
          <TabsTrigger value="files" className="data-[state=active]:bg-amber-500 data-[state=active]:text-black">
            Files ({files.length})
          </TabsTrigger>
          <TabsTrigger value="events" className="data-[state=active]:bg-amber-500 data-[state=active]:text-black">
            Events ({events.length})
          </TabsTrigger>
          <TabsTrigger value="collaborators" className="data-[state=active]:bg-amber-500 data-[state=active]:text-black">
            Collaborators
          </TabsTrigger>
          <TabsTrigger value="registration" className="data-[state=active]:bg-amber-500 data-[state=active]:text-black">
            PRO Registration
          </TabsTrigger>
          <TabsTrigger value="activity" className="data-[state=active]:bg-amber-500 data-[state=active]:text-black">
            Activity
          </TabsTrigger>
        </TabsList>

        {/* To-Do Lists Tab */}
        <TabsContent value="todos" className="space-y-4">
          <div className="flex items-center justify-between flex-wrap gap-3">
            <h2 className="text-lg font-semibold text-white">To-Do Lists</h2>
            <div className="flex items-center gap-2">
              <Button
                onClick={generateAIChecklist}
                disabled={isGeneratingChecklist}
                variant="outline"
                className="border-amber-500/30 text-amber-400 hover:bg-amber-500/10"
              >
                {isGeneratingChecklist ? (
                  <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                ) : (
                  <Sparkles className="h-4 w-4 mr-2" />
                )}
                AI Generate
              </Button>
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button className="bg-amber-500 hover:bg-amber-600 text-black">
                    <Plus className="h-4 w-4 mr-2" />
                    From Template
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent className="bg-zinc-900 border-zinc-800">
                  {templates.length === 0 ? (
                    <DropdownMenuItem disabled className="text-zinc-500">
                      No templates available
                    </DropdownMenuItem>
                  ) : (
                    templates.map((template) => (
                      <DropdownMenuItem
                        key={template.id}
                        onClick={() => applyTemplate(template)}
                        className="text-zinc-300 hover:text-white hover:bg-zinc-800"
                      >
                        {template.name}
                      </DropdownMenuItem>
                    ))
                  )}
                </DropdownMenuContent>
              </DropdownMenu>
            </div>
          </div>

          {checklists.length === 0 ? (
            <Card className="bg-zinc-900/50 border-zinc-800">
              <CardContent className="flex flex-col items-center justify-center py-12">
                <ListChecks className="h-12 w-12 text-zinc-700 mb-3" />
                <p className="text-zinc-500">No to-do lists yet</p>
                <p className="text-sm text-zinc-600 mt-1">Apply a template or generate with AI</p>
              </CardContent>
            </Card>
          ) : (
            <div className="space-y-4">
              {checklists.map((checklist) => {
                const completed = checklist.items?.filter(i => i.is_done).length || 0;
                const total = checklist.items?.length || 0;
                const progress = total > 0 ? (completed / total) * 100 : 0;

                return (
                  <Card key={checklist.id} className="bg-zinc-900/50 border-zinc-800">
                    <CardHeader className="pb-3">
                      <div className="flex items-center justify-between">
                        <CardTitle className="text-lg text-white">{checklist.template_name || "To-Do List"}</CardTitle>
                        <div className="flex items-center gap-2">
                          <span className="text-sm text-zinc-500">{completed}/{total}</span>
                          <Button
                            onClick={() => handleAddToChecklist(checklist)}
                            size="sm"
                            variant="ghost"
                            className="text-zinc-400 hover:text-white h-8"
                          >
                            <Plus className="h-4 w-4" />
                          </Button>
                        </div>
                      </div>
                      <Progress value={progress} className="h-1.5 bg-zinc-800" />
                    </CardHeader>
                    <CardContent className="space-y-2">
                      {checklist.items?.map((item, index) => (
                        <div
                          key={index}
                          className="flex items-start gap-3 p-3 rounded-lg hover:bg-zinc-800/50 border border-transparent hover:border-zinc-700"
                        >
                          <Checkbox
                            checked={item.is_done}
                            onCheckedChange={() => toggleChecklistItem(checklist, index)}
                            className="border-zinc-600 data-[state=checked]:bg-amber-500 data-[state=checked]:border-amber-500 mt-0.5"
                          />
                          <div className="flex-1 min-w-0">
                            <h4 className={cn(
                              "text-sm font-medium",
                              item.is_done ? "text-zinc-500 line-through" : "text-zinc-300"
                            )}>
                              {item.title}
                            </h4>
                            {item.description && (
                              <p className="text-xs text-zinc-500 mt-1">{item.description}</p>
                            )}
                            <div className="flex items-center gap-3 mt-2 text-xs">
                              {item.status && (
                                <Badge className={cn("text-xs", getStatusColor(item.status))}>
                                  {item.status.replace("_", " ")}
                                </Badge>
                              )}
                              {item.priority && (
                                <Badge className={cn("text-xs", getPriorityColor(item.priority))}>
                                  {item.priority}
                                </Badge>
                              )}
                              {item.assigned_to_name && (
                                <span className="text-zinc-500">
                                  Assigned to: {item.assigned_to_name}
                                </span>
                                )}
                                {item.due_date && (
                                <span className="text-zinc-500 flex items-center gap-1">
                                  <Calendar className="h-3 w-3" />
                                  {format(new Date(item.due_date), "MMM d")}
                                </span>
                                )}
                                {item.depends_on && item.depends_on.length > 0 && (
                                <span className="text-zinc-500">
                                  Depends on: {item.depends_on.map(idx => `#${idx + 1}`).join(", ")}
                                </span>
                                )}
                                </div>
                          </div>
                          <DropdownMenu>
                            <DropdownMenuTrigger asChild>
                              <Button variant="ghost" size="icon" className="text-zinc-500 hover:text-white h-8 w-8">
                                <MoreVertical className="h-4 w-4" />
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
                      ))}
                    </CardContent>
                  </Card>
                );
              })}
            </div>
          )}
        </TabsContent>

        {/* Timeline Tab */}
        <TabsContent value="timeline" className="space-y-4">
          <GanttChart checklists={checklists} />
        </TabsContent>

        {/* Notes Tab */}
        <TabsContent value="notes" className="space-y-4">
          <ProjectNotes project={project} />
        </TabsContent>

        {/* Chat Tab */}
        <TabsContent value="chat" className="space-y-4">
          <ProjectChat projectId={projectId} projectName={project.name} />
        </TabsContent>

        {/* Files Tab */}
        <TabsContent value="files" className="space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <h2 className="text-lg font-semibold text-white">Files & Assets</h2>
            <div className="flex items-center gap-3">
              <Select value={fileCategory} onValueChange={setFileCategory}>
                <SelectTrigger className="w-40 bg-zinc-800 border-zinc-700 text-white">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent className="bg-zinc-900 border-zinc-800">
                  <SelectItem value="DEMO" className="text-zinc-300">Demo</SelectItem>
                  <SelectItem value="MIX" className="text-zinc-300">Mix</SelectItem>
                  <SelectItem value="MASTER" className="text-zinc-300">Master</SelectItem>
                  <SelectItem value="APPROVED" className="text-zinc-300">✓ Approved for Release</SelectItem>
                  <SelectItem value="STEM" className="text-zinc-300">Stem</SelectItem>
                  <SelectItem value="ARTWORK" className="text-zinc-300">Artwork</SelectItem>
                  <SelectItem value="VIDEO" className="text-zinc-300">Video</SelectItem>
                  <SelectItem value="OTHER" className="text-zinc-300">Other</SelectItem>
                </SelectContent>
              </Select>
              <label>
                <input
                  type="file"
                  multiple
                  onChange={handleFileUpload}
                  className="hidden"
                  accept="audio/*,image/*,video/*,.pdf"
                />
                <Button className="bg-gradient-to-r from-[#D4AF37] to-[#C9A66C] hover:from-[#C9A66C] hover:to-[#D4AF37] text-black cursor-pointer">
                  <Upload className="h-4 w-4 mr-2" />
                  Upload
                </Button>
              </label>
            </div>
          </div>

          {files.length === 0 ? (
            <Card className="bg-zinc-900/50 border-zinc-800">
              <CardContent className="flex flex-col items-center justify-center py-12">
                <FileText className="h-12 w-12 text-zinc-700 mb-3" />
                <p className="text-zinc-500">No files uploaded</p>
              </CardContent>
            </Card>
          ) : (
            <>
              {/* Demos Section */}
              {files.filter(f => f.type === "DEMO").length > 0 && (
                <div className="space-y-3">
                  <h3 className="text-sm font-semibold text-zinc-400 uppercase tracking-wide">Demos</h3>
                  <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
                    {files.filter(f => f.type === "DEMO").map((file) => (
                      <Card key={file.id} className="bg-zinc-900/50 border-zinc-800 hover:border-zinc-700">
                        <CardContent className="p-4 space-y-3">
                          <div className="flex items-start justify-between gap-3">
                            <div className="flex items-start gap-3 flex-1 min-w-0">
                              <div className="p-2 rounded-lg bg-blue-500/10">
                                <FileText className="h-5 w-5 text-blue-400" />
                              </div>
                              <div className="flex-1 min-w-0">
                                <p className="font-medium text-white truncate">{file.file_name}</p>
                                <p className="text-xs text-zinc-500">{file.version_label || "v1"}</p>
                                {file.notes && <p className="text-xs text-zinc-600 mt-1 line-clamp-2">{file.notes}</p>}
                              </div>
                            </div>
                            <a href={file.file_url} target="_blank" rel="noopener noreferrer">
                              <Button variant="ghost" size="icon" className="text-zinc-500 hover:text-white">
                                <ExternalLink className="h-4 w-4" />
                              </Button>
                            </a>
                            <Button
                              variant="ghost"
                              size="icon"
                              onClick={() => setShowComments(showComments === file.id ? null : file.id)}
                              className="text-zinc-500 hover:text-white"
                            >
                              <MessageSquare className="h-4 w-4" />
                            </Button>
                          </div>
                          <MediaPlayer file={file} />
                          {showComments === file.id && (
                            <div className="mt-3">
                              <CommentSection fileId={file.id} projectId={projectId} />
                            </div>
                          )}
                        </CardContent>
                      </Card>
                    ))}
                  </div>
                </div>
              )}

              {/* Mixes Section */}
              {files.filter(f => f.type === "MIX").length > 0 && (
                <div className="space-y-3">
                  <h3 className="text-sm font-semibold text-zinc-400 uppercase tracking-wide">Mixes</h3>
                  <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
                    {files.filter(f => f.type === "MIX").map((file) => (
                      <Card key={file.id} className="bg-zinc-900/50 border-zinc-800 hover:border-zinc-700">
                        <CardContent className="p-4 space-y-3">
                          <div className="flex items-start justify-between gap-3">
                            <div className="flex items-start gap-3 flex-1 min-w-0">
                              <div className="p-2 rounded-lg bg-purple-500/10">
                                <FileText className="h-5 w-5 text-purple-400" />
                              </div>
                              <div className="flex-1 min-w-0">
                                <p className="font-medium text-white truncate">{file.file_name}</p>
                                <p className="text-xs text-zinc-500">{file.version_label || "v1"}</p>
                                {file.notes && <p className="text-xs text-zinc-600 mt-1 line-clamp-2">{file.notes}</p>}
                              </div>
                            </div>
                            <a href={file.file_url} target="_blank" rel="noopener noreferrer">
                              <Button variant="ghost" size="icon" className="text-zinc-500 hover:text-white">
                                <ExternalLink className="h-4 w-4" />
                              </Button>
                            </a>
                            <Button
                              variant="ghost"
                              size="icon"
                              onClick={() => setShowComments(showComments === file.id ? null : file.id)}
                              className="text-zinc-500 hover:text-white"
                            >
                              <MessageSquare className="h-4 w-4" />
                            </Button>
                          </div>
                          <MediaPlayer file={file} />
                          {showComments === file.id && (
                            <div className="mt-3">
                              <CommentSection fileId={file.id} projectId={projectId} />
                            </div>
                          )}
                        </CardContent>
                      </Card>
                    ))}
                  </div>
                </div>
              )}

              {/* Masters Section */}
              {files.filter(f => f.type === "MASTER").length > 0 && (
                <div className="space-y-3">
                  <h3 className="text-sm font-semibold text-zinc-400 uppercase tracking-wide">Masters</h3>
                  <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
                    {files.filter(f => f.type === "MASTER").map((file) => (
                      <Card key={file.id} className="bg-zinc-900/50 border-zinc-800 hover:border-[#D4AF37]">
                        <CardContent className="p-4 space-y-3">
                          <div className="flex items-start justify-between gap-3">
                            <div className="flex items-start gap-3 flex-1 min-w-0">
                              <div className="p-2 rounded-lg bg-[#D4AF37]/10">
                                <FileText className="h-5 w-5 text-[#D4AF37]" />
                              </div>
                              <div className="flex-1 min-w-0">
                                <p className="font-medium text-white truncate">{file.file_name}</p>
                                <p className="text-xs text-zinc-500">{file.version_label || "v1"}</p>
                                {file.notes && <p className="text-xs text-zinc-600 mt-1 line-clamp-2">{file.notes}</p>}
                              </div>
                            </div>
                            <a href={file.file_url} target="_blank" rel="noopener noreferrer">
                              <Button variant="ghost" size="icon" className="text-zinc-500 hover:text-white">
                                <ExternalLink className="h-4 w-4" />
                              </Button>
                            </a>
                            <Button
                              variant="ghost"
                              size="icon"
                              onClick={() => setShowComments(showComments === file.id ? null : file.id)}
                              className="text-zinc-500 hover:text-white"
                            >
                              <MessageSquare className="h-4 w-4" />
                            </Button>
                          </div>
                          <MediaPlayer file={file} />
                          {showComments === file.id && (
                            <div className="mt-3">
                              <CommentSection fileId={file.id} projectId={projectId} />
                            </div>
                          )}
                        </CardContent>
                      </Card>
                    ))}
                  </div>
                </div>
              )}

              {/* Approved for Release */}
              {files.filter(f => f.type === "APPROVED").length > 0 && (
                <div className="space-y-3">
                  <h3 className="text-sm font-semibold text-emerald-400 uppercase tracking-wide flex items-center gap-2">
                    <CheckCircle2 className="h-4 w-4" />
                    Approved for Release
                  </h3>
                  <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
                    {files.filter(f => f.type === "APPROVED").map((file) => (
                      <Card key={file.id} className="bg-emerald-500/10 border-emerald-500/30 hover:border-emerald-500/50">
                        <CardContent className="p-4 space-y-3">
                          <div className="flex items-start justify-between gap-3">
                            <div className="flex items-start gap-3 flex-1 min-w-0">
                              <div className="p-2 rounded-lg bg-emerald-500/20">
                                <CheckCircle2 className="h-5 w-5 text-emerald-400" />
                              </div>
                              <div className="flex-1 min-w-0">
                                <p className="font-medium text-white truncate">{file.file_name}</p>
                                <p className="text-xs text-emerald-400">{file.version_label || "v1"}</p>
                                {file.notes && <p className="text-xs text-zinc-600 mt-1 line-clamp-2">{file.notes}</p>}
                              </div>
                            </div>
                            <a href={file.file_url} target="_blank" rel="noopener noreferrer">
                              <Button variant="ghost" size="icon" className="text-zinc-500 hover:text-white">
                                <ExternalLink className="h-4 w-4" />
                              </Button>
                            </a>
                            <Button
                              variant="ghost"
                              size="icon"
                              onClick={() => setShowComments(showComments === file.id ? null : file.id)}
                              className="text-zinc-500 hover:text-white"
                            >
                              <MessageSquare className="h-4 w-4" />
                            </Button>
                          </div>
                          <MediaPlayer file={file} />
                          {showComments === file.id && (
                            <div className="mt-3">
                              <CommentSection fileId={file.id} projectId={projectId} />
                            </div>
                          )}
                        </CardContent>
                      </Card>
                    ))}
                  </div>
                </div>
              )}

              {/* Other Files */}
              {files.filter(f => !["DEMO", "MIX", "MASTER"].includes(f.type)).length > 0 && (
                <div className="space-y-3">
                  <h3 className="text-sm font-semibold text-zinc-400 uppercase tracking-wide">Other Files</h3>
                  <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
                    {files.filter(f => !["DEMO", "MIX", "MASTER"].includes(f.type)).map((file) => (
                      <Card key={file.id} className="bg-zinc-900/50 border-zinc-800 hover:border-zinc-700">
                        <CardContent className="p-4 space-y-3">
                          <div className="flex items-start justify-between gap-3">
                            <div className="flex items-start gap-3 flex-1 min-w-0">
                              <div className="p-2 rounded-lg bg-zinc-800">
                                <FileText className="h-5 w-5 text-zinc-400" />
                              </div>
                              <div className="flex-1 min-w-0">
                                <p className="font-medium text-white truncate">{file.file_name}</p>
                                <p className="text-xs text-zinc-500">{file.type} • {file.version_label || "v1"}</p>
                                {file.notes && <p className="text-xs text-zinc-600 mt-1 line-clamp-2">{file.notes}</p>}
                              </div>
                            </div>
                            <a href={file.file_url} target="_blank" rel="noopener noreferrer">
                              <Button variant="ghost" size="icon" className="text-zinc-500 hover:text-white">
                                <ExternalLink className="h-4 w-4" />
                              </Button>
                            </a>
                            <Button
                              variant="ghost"
                              size="icon"
                              onClick={() => setShowComments(showComments === file.id ? null : file.id)}
                              className="text-zinc-500 hover:text-white"
                            >
                              <MessageSquare className="h-4 w-4" />
                            </Button>
                          </div>
                          <MediaPlayer file={file} />
                          {showComments === file.id && (
                            <div className="mt-3">
                              <CommentSection fileId={file.id} projectId={projectId} />
                            </div>
                          )}
                        </CardContent>
                      </Card>
                    ))}
                  </div>
                </div>
              )}
            </>
          )}
        </TabsContent>

        {/* Collaborators Tab */}
        <TabsContent value="collaborators" className="space-y-4">
          <CollaboratorManager projectId={projectId} artistId={project?.artist_id} />
        </TabsContent>

        {/* PRO Registration Tab */}
        <TabsContent value="registration" className="space-y-4">
          <PRORegistrationHelper project={project} />
        </TabsContent>

        {/* Activity Tab */}
        <TabsContent value="activity" className="space-y-4">
          <div className="grid lg:grid-cols-2 gap-6">
            <ActivityFeed projectId={projectId} />
            <Card className="bg-zinc-900/50 border-zinc-800">
              <CardHeader>
                <CardTitle className="text-lg text-white flex items-center gap-2">
                  <Users className="h-5 w-5 text-amber-500" />
                  Collaboration Tips
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-3 text-sm text-zinc-400">
                <div className="p-3 rounded-lg bg-zinc-800/50">
                  <p className="font-medium text-white mb-1">💬 Real-time Updates</p>
                  <p>Activity and comments refresh every 5 seconds so you see team changes instantly.</p>
                </div>
                <div className="p-3 rounded-lg bg-zinc-800/50">
                  <p className="font-medium text-white mb-1">📝 Comment on Files</p>
                  <p>Click the message icon on any file to leave feedback and discuss with your team.</p>
                </div>
                <div className="p-3 rounded-lg bg-zinc-800/50">
                  <p className="font-medium text-white mb-1">🔔 Stay Notified</p>
                  <p>Check the bell icon in the top menu for notifications about project activity.</p>
                </div>
                <div className="p-3 rounded-lg bg-zinc-800/50">
                  <p className="font-medium text-white mb-1">✅ Track Progress</p>
                  <p>All task updates and file uploads are logged in the activity feed.</p>
                </div>
              </CardContent>
            </Card>
          </div>
        </TabsContent>

        {/* Events Tab */}
        <TabsContent value="events" className="space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-semibold text-white">Related Events</h2>
            <Link to={createPageUrl("Calendar") + `?project=${projectId}`}>
              <Button className="bg-amber-500 hover:bg-amber-600 text-black">
                <Plus className="h-4 w-4 mr-2" />
                Add Event
              </Button>
            </Link>
          </div>

          {events.length === 0 ? (
            <Card className="bg-zinc-900/50 border-zinc-800">
              <CardContent className="flex flex-col items-center justify-center py-12">
                <Calendar className="h-12 w-12 text-zinc-700 mb-3" />
                <p className="text-zinc-500">No events scheduled</p>
              </CardContent>
            </Card>
          ) : (
            <div className="space-y-2">
              {events.map((event) => (
                <Card key={event.id} className="bg-zinc-900/50 border-zinc-800">
                  <CardContent className="p-4 flex items-center gap-4">
                    <div className="p-2 rounded-lg bg-zinc-800">
                      <Calendar className="h-5 w-5 text-zinc-400" />
                    </div>
                    <div className="flex-1">
                      <h3 className="font-medium text-white">{event.title}</h3>
                      <p className="text-sm text-zinc-500">
                        {format(new Date(event.start_datetime), "MMM d, yyyy 'at' h:mm a")}
                        {event.location && ` • ${event.location}`}
                      </p>
                    </div>
                    <Badge className="bg-zinc-800 text-zinc-400">
                      {event.type}
                    </Badge>
                  </CardContent>
                </Card>
              ))}
            </div>
          )}
        </TabsContent>
      </Tabs>

      {/* Task Dialog */}
      <Dialog open={isTaskDialogOpen} onOpenChange={(open) => {
        if (!open) {
          setIsTaskDialogOpen(false);
          setEditingTask(null);
          setEditingChecklistId(null);
          setEditingItemIndex(null);
          resetTaskForm();
        }
      }}>
        <DialogContent className="bg-zinc-900 border-zinc-800 text-white">
          <DialogHeader>
            <DialogTitle>{editingChecklistId !== null ? (editingItemIndex !== null ? "Edit To-Do" : "Add To-Do") : (editingTask ? "Edit Task" : "Add Task")}</DialogTitle>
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
                    {TASK_STATUSES.map((status) => (
                      <SelectItem key={status} value={status} className="text-zinc-300">
                        {status.replace("_", " ")}
                      </SelectItem>
                    ))}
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
                    {bandMembers
                      .filter(m => m.artist_id === project?.artist_id)
                      .map((member) => (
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
            {editingChecklistId !== null && (
              <div className="space-y-2">
                <Label className="text-zinc-400">Dependencies</Label>
                <p className="text-xs text-zinc-600 mb-2">Select tasks that must be completed first</p>
                <div className="space-y-2 max-h-40 overflow-y-auto p-2 bg-zinc-800 rounded border border-zinc-700">
                  {checklists
                    .find(c => c.id === editingChecklistId)
                    ?.items?.map((item, idx) => (
                      <label key={idx} className="flex items-center gap-2 cursor-pointer hover:bg-zinc-700 p-2 rounded">
                        <input
                          type="checkbox"
                          checked={taskFormData.depends_on?.includes(idx)}
                          onChange={(e) => {
                            const newDeps = e.target.checked
                              ? [...(taskFormData.depends_on || []), idx]
                              : taskFormData.depends_on?.filter(i => i !== idx) || [];
                            setTaskFormData({ ...taskFormData, depends_on: newDeps });
                          }}
                          className="rounded border-zinc-600"
                        />
                        <span className="text-sm text-zinc-300">
                          #{idx + 1}: {item.title}
                        </span>
                      </label>
                    ))}
                </div>
              </div>
            )}
          </div>
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => {
                setIsTaskDialogOpen(false);
                setEditingTask(null);
                resetTaskForm();
              }}
              className="border-zinc-700 text-zinc-400 hover:text-white"
            >
              Cancel
            </Button>
            <Button
              onClick={handleTaskSubmit}
              disabled={!taskFormData.title}
              className="bg-amber-500 hover:bg-amber-600 text-black"
            >
              {editingTask ? "Save Changes" : "Add Task"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}