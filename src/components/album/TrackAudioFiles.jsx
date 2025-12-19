import React, { useState } from "react";
import { base44 } from "@/api/base44Client";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Upload, Music2, Loader2 } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import FileCard from "@/components/file/FileCard";
import { toast } from "sonner";
import { useTrackAccess } from "./useTrackAccess";

export default function TrackAudioFiles({ projectId, artistId, tracks, collaborators }) {
  const queryClient = useQueryClient();
  const { accessibleTracks, hasFullAccess } = useTrackAccess(projectId, artistId, tracks);
  const [isUploading, setIsUploading] = useState(false);
  const [selectedTrackId, setSelectedTrackId] = useState("");
  const [fileCategory, setFileCategory] = useState("DEMO");
  const [fileVersion, setFileVersion] = useState("");
  const [fileNotes, setFileNotes] = useState("");

  const { data: files = [] } = useQuery({
    queryKey: ["files", projectId],
    queryFn: () => base44.entities.FileAsset.filter({ project_id: projectId }),
    enabled: !!projectId,
  });

  const createFileMutation = useMutation({
    mutationFn: async (data) => {
      const user = await base44.auth.me();
      const file = await base44.entities.FileAsset.create(data);
      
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
      queryClient.invalidateQueries({ queryKey: ["files"] });
      queryClient.invalidateQueries({ queryKey: ["activities"] });
    },
  });

  const handleFileUpload = async (e) => {
    const uploadedFiles = Array.from(e.target.files);
    if (uploadedFiles.length === 0 || !selectedTrackId) {
      toast.error("Please select a track first");
      return;
    }

    setIsUploading(true);
    try {
      const user = await base44.auth.me();
      for (const file of uploadedFiles) {
        const { file_url } = await base44.integrations.Core.UploadFile({ file });
        await createFileMutation.mutateAsync({
          project_id: projectId,
          artist_id: artistId,
          uploaded_by_user_id: user.id,
          uploaded_by_name: user.full_name || user.email,
          type: fileCategory,
          file_url,
          file_name: file.name,
          version_label: fileVersion || "v1",
          notes: fileNotes,
          file_size: file.size,
          metadata: { track_id: selectedTrackId }
        });
      }
      setFileVersion("");
      setFileNotes("");
      toast.success("File uploaded successfully");
    } catch (error) {
      toast.error("Failed to upload file");
    } finally {
      setIsUploading(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Upload Section */}
      <Card className="bg-zinc-900/50 border-zinc-800">
        <CardHeader>
          <CardTitle className="text-lg text-white">Upload Audio File</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid md:grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label className="text-zinc-400">Select Track *</Label>
              <Select value={selectedTrackId} onValueChange={setSelectedTrackId}>
                <SelectTrigger className="bg-zinc-800 border-zinc-700 text-white">
                  <SelectValue placeholder="Choose a track" />
                </SelectTrigger>
                <SelectContent className="bg-zinc-800 border-zinc-700">
                  {accessibleTracks.map((track) => (
                    <SelectItem key={track.id} value={track.id} className="text-zinc-300">
                      {track.track_number}. {track.title}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label className="text-zinc-400">File Type</Label>
              <Select value={fileCategory} onValueChange={setFileCategory}>
                <SelectTrigger className="bg-zinc-800 border-zinc-700 text-white">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent className="bg-zinc-800 border-zinc-700">
                  <SelectItem value="DEMO" className="text-zinc-300">Demo</SelectItem>
                  <SelectItem value="MIX" className="text-zinc-300">Mix</SelectItem>
                  <SelectItem value="MASTER" className="text-zinc-300">Master</SelectItem>
                  <SelectItem value="STEM" className="text-zinc-300">Stem</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>
          <div className="grid md:grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label className="text-zinc-400">Version Label</Label>
              <Input
                value={fileVersion}
                onChange={(e) => setFileVersion(e.target.value)}
                placeholder="e.g., v1, Final Mix"
                className="bg-zinc-800 border-zinc-700 text-white"
              />
            </div>
            <div className="space-y-2">
              <Label className="text-zinc-400">Notes</Label>
              <Input
                value={fileNotes}
                onChange={(e) => setFileNotes(e.target.value)}
                placeholder="Optional notes"
                className="bg-zinc-800 border-zinc-700 text-white"
              />
            </div>
          </div>
          <div>
            <input
              type="file"
              id="file-upload"
              multiple
              accept="audio/*"
              onChange={handleFileUpload}
              className="hidden"
              disabled={!selectedTrackId || isUploading}
            />
            <label htmlFor="file-upload">
              <Button
                type="button"
                disabled={!selectedTrackId || isUploading}
                className="w-full bg-amber-500 hover:bg-amber-600 text-black"
                onClick={() => document.getElementById('file-upload').click()}
              >
                {isUploading ? (
                  <>
                    <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                    Uploading...
                  </>
                ) : (
                  <>
                    <Upload className="h-4 w-4 mr-2" />
                    Upload Files
                  </>
                )}
              </Button>
            </label>
          </div>
        </CardContent>
      </Card>

      {/* Files by Track */}
      {accessibleTracks.map((track) => {
        const trackFiles = files.filter(f => f.metadata?.track_id === track.id);
        
        if (trackFiles.length === 0) return null;

        return (
          <Card key={track.id} className="bg-zinc-900/50 border-zinc-800">
            <CardHeader>
              <CardTitle className="text-lg text-white flex items-center gap-3">
                <div className="flex items-center justify-center w-8 h-8 rounded-full bg-amber-500/20 text-amber-500 text-sm font-bold">
                  {track.track_number}
                </div>
                {track.title}
                <span className="text-sm text-zinc-500 font-normal">({trackFiles.length} files)</span>
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
                {trackFiles.map((file) => (
                  <FileCard
                    key={file.id}
                    file={file}
                    projectId={projectId}
                    collaborators={collaborators}
                  />
                ))}
              </div>
            </CardContent>
          </Card>
        );
      })}

      {files.filter(f => !f.metadata?.track_id).length > 0 && (
        <Card className="bg-zinc-900/50 border-zinc-800">
          <CardHeader>
            <CardTitle className="text-lg text-white">Unassigned Files</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {files
                .filter(f => !f.metadata?.track_id)
                .map((file) => (
                  <FileCard
                    key={file.id}
                    file={file}
                    projectId={projectId}
                    collaborators={collaborators}
                  />
                ))}
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}