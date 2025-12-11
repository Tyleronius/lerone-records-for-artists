import React, { useState, useEffect } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { base44 } from "@/api/base44Client";
import ReactQuill from "react-quill";
import "react-quill/dist/quill.snow.css";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Save, Loader2 } from "lucide-react";
import { toast } from "sonner";

export default function ProjectNotes({ project }) {
  const [notes, setNotes] = useState(project?.notes || "");
  const [hasChanges, setHasChanges] = useState(false);
  const queryClient = useQueryClient();

  useEffect(() => {
    setNotes(project?.notes || "");
  }, [project?.notes]);

  const updateProjectMutation = useMutation({
    mutationFn: (data) => base44.entities.Project.update(project.id, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["project", project.id] });
      setHasChanges(false);
      toast.success("Notes saved successfully");
    },
  });

  const handleSave = () => {
    updateProjectMutation.mutate({ notes });
  };

  const handleChange = (value) => {
    setNotes(value);
    setHasChanges(true);
  };

  const modules = {
    toolbar: [
      [{ header: [1, 2, 3, false] }],
      ["bold", "italic", "underline", "strike"],
      [{ list: "ordered" }, { list: "bullet" }],
      ["blockquote", "code-block"],
      ["link"],
      ["clean"],
    ],
  };

  return (
    <Card className="bg-zinc-900/50 border-zinc-800">
      <CardHeader className="flex flex-row items-center justify-between pb-3">
        <CardTitle className="text-white">Collaborative Notes</CardTitle>
        <Button
          onClick={handleSave}
          disabled={!hasChanges || updateProjectMutation.isPending}
          className="bg-amber-500 hover:bg-amber-600 text-black"
          size="sm"
        >
          {updateProjectMutation.isPending ? (
            <Loader2 className="h-4 w-4 mr-2 animate-spin" />
          ) : (
            <Save className="h-4 w-4 mr-2" />
          )}
          {hasChanges ? "Save" : "Saved"}
        </Button>
      </CardHeader>
      <CardContent>
        <div className="bg-white rounded-lg">
          <ReactQuill
            value={notes}
            onChange={handleChange}
            modules={modules}
            theme="snow"
            className="min-h-[300px]"
            placeholder="Add project notes, brainstorming ideas, meeting notes..."
          />
        </div>
        <p className="text-xs text-zinc-500 mt-2">
          💡 Tip: These notes auto-save and are visible to all team members
        </p>
      </CardContent>
    </Card>
  );
}