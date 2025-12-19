import React, { useState } from "react";
import { base44 } from "@/api/base44Client";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Plus, Edit, Trash2, CheckCircle, AlertCircle } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Progress } from "@/components/ui/progress";
import { toast } from "sonner";
import { cn } from "@/lib/utils";

const SPLIT_ROLES = [
  "ARTIST", "PRODUCER", "SONGWRITER", "FEATURED_ARTIST", 
  "MIXER", "ENGINEER", "PUBLISHER", "LABEL", "OTHER"
];

const SPLIT_TYPES = [
  { value: "MASTER", label: "Master Recording" },
  { value: "PUBLISHING", label: "Publishing" },
  { value: "PERFORMANCE", label: "Performance" },
  { value: "MECHANICAL", label: "Mechanical" }
];

export default function SplitsManager({ projectId, artistId }) {
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [editingSplit, setEditingSplit] = useState(null);
  const [selectedType, setSelectedType] = useState("MASTER");
  const [formData, setFormData] = useState({
    contributor_name: "",
    contributor_email: "",
    role: "ARTIST",
    split_type: "MASTER",
    percentage: "",
    notes: ""
  });

  const queryClient = useQueryClient();

  const { data: splits = [] } = useQuery({
    queryKey: ["splits", projectId],
    queryFn: () => base44.entities.Split.filter({ project_id: projectId, track_id: null }),
    enabled: !!projectId,
  });

  const createMutation = useMutation({
    mutationFn: (data) => base44.entities.Split.create(data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["splits"] });
      setIsDialogOpen(false);
      resetForm();
      toast.success("Split added!");
    },
  });

  const updateMutation = useMutation({
    mutationFn: ({ id, data }) => base44.entities.Split.update(id, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["splits"] });
      setIsDialogOpen(false);
      setEditingSplit(null);
      resetForm();
      toast.success("Split updated!");
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (id) => base44.entities.Split.delete(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["splits"] });
      toast.success("Split removed!");
    },
  });

  const resetForm = () => {
    setFormData({
      contributor_name: "",
      contributor_email: "",
      role: "ARTIST",
      split_type: selectedType,
      percentage: "",
      notes: ""
    });
  };

  const handleEdit = (split) => {
    setFormData({
      contributor_name: split.contributor_name || "",
      contributor_email: split.contributor_email || "",
      role: split.role || "ARTIST",
      split_type: split.split_type || "MASTER",
      percentage: split.percentage?.toString() || "",
      notes: split.notes || ""
    });
    setEditingSplit(split);
    setIsDialogOpen(true);
  };

  const handleSubmit = () => {
    if (!formData.contributor_name || !formData.percentage) {
      toast.error("Please fill in required fields");
      return;
    }

    const data = {
      project_id: projectId,
      artist_id: artistId,
      track_id: null,
      ...formData,
      percentage: parseFloat(formData.percentage)
    };

    if (editingSplit) {
      updateMutation.mutate({ id: editingSplit.id, data });
    } else {
      createMutation.mutate(data);
    }
  };

  const splitsByType = SPLIT_TYPES.reduce((acc, type) => {
    acc[type.value] = splits.filter(s => s.split_type === type.value);
    return acc;
  }, {});

  const getTotalPercentage = (type) => {
    return splitsByType[type]?.reduce((sum, s) => sum + (s.percentage || 0), 0) || 0;
  };

  return (
    <div className="space-y-6">
      {SPLIT_TYPES.map((type) => {
        const typeSplits = splitsByType[type.value] || [];
        const total = getTotalPercentage(type.value);
        const isComplete = total === 100;

        return (
          <Card key={type.value} className="bg-zinc-900/50 border-zinc-800">
            <CardHeader className="flex flex-row items-center justify-between">
              <div className="flex-1">
                <CardTitle className="text-white text-lg flex items-center gap-2">
                  {type.label}
                  {isComplete ? (
                    <CheckCircle className="h-4 w-4 text-green-500" />
                  ) : (
                    <AlertCircle className="h-4 w-4 text-amber-500" />
                  )}
                </CardTitle>
                <div className="flex items-center gap-3 mt-2">
                  <Progress value={total} className="flex-1 h-2 bg-zinc-800" />
                  <span className={cn(
                    "text-sm font-medium",
                    total === 100 ? "text-green-400" : total > 100 ? "text-red-400" : "text-amber-400"
                  )}>
                    {total}%
                  </span>
                </div>
              </div>
              <Button
                onClick={() => {
                  setSelectedType(type.value);
                  setFormData({ ...formData, split_type: type.value });
                  setIsDialogOpen(true);
                }}
                size="sm"
                className="bg-amber-500 hover:bg-amber-600 text-black ml-4"
              >
                <Plus className="h-4 w-4 mr-2" />
                Add
              </Button>
            </CardHeader>
            <CardContent>
              {typeSplits.length === 0 ? (
                <p className="text-center text-zinc-500 text-sm py-4">No splits added yet</p>
              ) : (
                <div className="space-y-2">
                  {typeSplits.map((split) => (
                    <div
                      key={split.id}
                      className="flex items-center justify-between p-3 rounded-lg bg-zinc-800/50 border border-zinc-800"
                    >
                      <div className="flex-1">
                        <div className="flex items-center gap-2">
                          <h4 className="font-medium text-white">{split.contributor_name}</h4>
                          <Badge variant="outline" className="border-zinc-700 text-zinc-400 text-xs">
                            {split.role}
                          </Badge>
                        </div>
                        {split.contributor_email && (
                          <p className="text-xs text-zinc-500 mt-1">{split.contributor_email}</p>
                        )}
                      </div>
                      <div className="flex items-center gap-3">
                        <span className="text-lg font-bold text-amber-500">{split.percentage}%</span>
                        <Button
                          variant="ghost"
                          size="icon"
                          onClick={() => handleEdit(split)}
                          className="h-8 w-8 text-zinc-500 hover:text-white"
                        >
                          <Edit className="h-4 w-4" />
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon"
                          onClick={() => deleteMutation.mutate(split.id)}
                          className="h-8 w-8 text-zinc-500 hover:text-red-400"
                        >
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        );
      })}

      <Dialog open={isDialogOpen} onOpenChange={(open) => {
        if (!open) {
          setIsDialogOpen(false);
          setEditingSplit(null);
          resetForm();
        }
      }}>
        <DialogContent className="bg-zinc-900 border-zinc-800 text-white max-w-md">
          <DialogHeader>
            <DialogTitle>{editingSplit ? "Edit Split" : "Add Split"}</DialogTitle>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <div className="space-y-2">
              <Label className="text-zinc-400">Contributor Name *</Label>
              <Input
                value={formData.contributor_name}
                onChange={(e) => setFormData({ ...formData, contributor_name: e.target.value })}
                placeholder="John Doe"
                className="bg-zinc-800 border-zinc-700 text-white"
              />
            </div>
            <div className="space-y-2">
              <Label className="text-zinc-400">Email</Label>
              <Input
                type="email"
                value={formData.contributor_email}
                onChange={(e) => setFormData({ ...formData, contributor_email: e.target.value })}
                placeholder="john@example.com"
                className="bg-zinc-800 border-zinc-700 text-white"
              />
            </div>
            <div className="space-y-2">
              <Label className="text-zinc-400">Role *</Label>
              <Select
                value={formData.role}
                onValueChange={(value) => setFormData({ ...formData, role: value })}
              >
                <SelectTrigger className="bg-zinc-800 border-zinc-700 text-white">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent className="bg-zinc-800 border-zinc-700">
                  {SPLIT_ROLES.map((role) => (
                    <SelectItem key={role} value={role} className="text-zinc-300">
                      {role}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label className="text-zinc-400">Split Type *</Label>
              <Select
                value={formData.split_type}
                onValueChange={(value) => setFormData({ ...formData, split_type: value })}
              >
                <SelectTrigger className="bg-zinc-800 border-zinc-700 text-white">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent className="bg-zinc-800 border-zinc-700">
                  {SPLIT_TYPES.map((type) => (
                    <SelectItem key={type.value} value={type.value} className="text-zinc-300">
                      {type.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label className="text-zinc-400">Percentage *</Label>
              <Input
                type="number"
                min="0"
                max="100"
                step="0.01"
                value={formData.percentage}
                onChange={(e) => setFormData({ ...formData, percentage: e.target.value })}
                placeholder="25"
                className="bg-zinc-800 border-zinc-700 text-white"
              />
            </div>
            <div className="space-y-2">
              <Label className="text-zinc-400">Notes</Label>
              <Textarea
                value={formData.notes}
                onChange={(e) => setFormData({ ...formData, notes: e.target.value })}
                placeholder="Additional information..."
                className="bg-zinc-800 border-zinc-700 text-white min-h-20"
              />
            </div>
          </div>
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => {
                setIsDialogOpen(false);
                setEditingSplit(null);
                resetForm();
              }}
              className="border-zinc-700 text-zinc-400 hover:text-white"
            >
              Cancel
            </Button>
            <Button
              onClick={handleSubmit}
              disabled={!formData.contributor_name || !formData.percentage}
              className="bg-amber-500 hover:bg-amber-600 text-black"
            >
              {editingSplit ? "Save Changes" : "Add Split"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}