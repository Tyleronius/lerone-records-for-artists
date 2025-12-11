import React, { useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { ExternalLink, MessageSquare, Upload, Loader2, ChevronDown, ChevronUp } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import MediaPlayer from "@/components/MediaPlayer";
import CommentSection from "@/components/CommentSection";
import { cn } from "@/lib/utils";

const COLUMNS = [
  { id: "DEMO", label: "Demo", color: "bg-blue-500/10 border-blue-500/30" },
  { id: "MIX", label: "Mixed", color: "bg-purple-500/10 border-purple-500/30" },
  { id: "MASTER", label: "Mastered", color: "bg-amber-500/10 border-amber-500/30" },
  { id: "STEM", label: "Stems", color: "bg-cyan-500/10 border-cyan-500/30" },
  { id: "APPROVED", label: "✓ Approved", color: "bg-emerald-500/10 border-emerald-500/30" }
];

export default function FileColumnsView({ files, projectId, onUpload, isUploading }) {
  const [expandedFile, setExpandedFile] = useState(null);
  const [collapsedColumns, setCollapsedColumns] = useState([]);
  const [uploadColumn, setUploadColumn] = useState("DEMO");
  const [versionLabel, setVersionLabel] = useState("");
  const [notes, setNotes] = useState("");

  const toggleColumn = (columnId) => {
    setCollapsedColumns(prev => 
      prev.includes(columnId) 
        ? prev.filter(id => id !== columnId)
        : [...prev, columnId]
    );
  };

  const handleUpload = async (e, columnType) => {
    const uploadedFiles = Array.from(e.target.files);
    if (uploadedFiles.length === 0) return;
    
    await onUpload(uploadedFiles, columnType, versionLabel, notes);
    setVersionLabel("");
    setNotes("");
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h3 className="text-lg font-semibold text-white">Audio Files</h3>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-4">
        {COLUMNS.map((column) => {
          const columnFiles = files.filter(f => f.type === column.id);
          const isCollapsed = collapsedColumns.includes(column.id);
          
          return (
            <Card 
              key={column.id} 
              className={cn(
                "border-2 transition-all",
                column.color,
                isCollapsed && "lg:col-span-1"
              )}
            >
              <CardHeader className="pb-3">
                <div className="flex items-center justify-between">
                  <CardTitle className="text-base text-white">{column.label}</CardTitle>
                  <div className="flex items-center gap-2">
                    <Badge variant="outline" className="border-zinc-700 text-zinc-400">
                      {columnFiles.length}
                    </Badge>
                    <Button
                      variant="ghost"
                      size="icon"
                      onClick={() => toggleColumn(column.id)}
                      className="h-6 w-6 text-zinc-500 hover:text-white"
                    >
                      {isCollapsed ? (
                        <ChevronDown className="h-3 w-3" />
                      ) : (
                        <ChevronUp className="h-3 w-3" />
                      )}
                    </Button>
                  </div>
                </div>
              </CardHeader>
              {!isCollapsed && (
                <CardContent className="space-y-3">
                  {/* Upload Section */}
                  <div className="p-3 rounded-lg bg-zinc-800/50 border border-zinc-700 space-y-2">
                  <Input
                    placeholder="Version (e.g., v1)"
                    value={uploadColumn === column.id ? versionLabel : ""}
                    onChange={(e) => {
                      setUploadColumn(column.id);
                      setVersionLabel(e.target.value);
                    }}
                    className="bg-zinc-900 border-zinc-700 text-white text-xs h-8"
                  />
                  <label className="cursor-pointer">
                    <input
                      type="file"
                      multiple
                      onChange={(e) => {
                        setUploadColumn(column.id);
                        handleUpload(e, column.id);
                      }}
                      className="hidden"
                      accept="audio/*"
                    />
                    <Button
                      type="button"
                      size="sm"
                      className="w-full bg-zinc-700 hover:bg-zinc-600 text-white h-8"
                      disabled={isUploading}
                      asChild
                    >
                      <span>
                        {isUploading && uploadColumn === column.id ? (
                          <Loader2 className="h-3 w-3 mr-2 animate-spin" />
                        ) : (
                          <Upload className="h-3 w-3 mr-2" />
                        )}
                        Upload
                      </span>
                    </Button>
                  </label>
                </div>

                {/* Files List */}
                <div className="space-y-2">
                  {columnFiles.length === 0 ? (
                    <div className="text-center py-8 text-zinc-600 text-xs">
                      No files yet
                    </div>
                  ) : (
                    columnFiles.map((file) => {
                      const isExpanded = expandedFile === file.id;
                      return (
                        <div
                          key={file.id}
                          className="rounded-lg bg-zinc-900/50 border border-zinc-800 hover:border-zinc-700 transition-colors"
                        >
                          <div className="p-3 space-y-2">
                            <div className="flex items-start justify-between gap-2">
                              <div className="flex-1 min-w-0">
                                <p className="text-xs font-medium text-white truncate">
                                  {file.file_name}
                                </p>
                                <div className="flex items-center gap-2 mt-1">
                                  <Badge variant="outline" className="border-zinc-700 text-zinc-400 text-xs h-4 px-1">
                                    {file.version_label || "v1"}
                                  </Badge>
                                  {file.uploaded_by_name && (
                                    <span className="text-xs text-zinc-600">by {file.uploaded_by_name}</span>
                                  )}
                                </div>
                              </div>
                              <div className="flex gap-1">
                                <a href={file.file_url} target="_blank" rel="noopener noreferrer">
                                  <Button
                                    variant="ghost"
                                    size="icon"
                                    className="h-6 w-6 text-zinc-500 hover:text-white"
                                  >
                                    <ExternalLink className="h-3 w-3" />
                                  </Button>
                                </a>
                                <Button
                                  variant="ghost"
                                  size="icon"
                                  onClick={() => setExpandedFile(isExpanded ? null : file.id)}
                                  className="h-6 w-6 text-zinc-500 hover:text-white"
                                >
                                  {isExpanded ? (
                                    <ChevronUp className="h-3 w-3" />
                                  ) : (
                                    <ChevronDown className="h-3 w-3" />
                                  )}
                                </Button>
                              </div>
                            </div>

                            {file.notes && (
                              <div className="p-2 rounded bg-zinc-800/50 border border-zinc-700">
                                <p className="text-xs text-zinc-400 line-clamp-2">{file.notes}</p>
                              </div>
                            )}

                            <MediaPlayer file={file} />
                          </div>

                          {isExpanded && (
                            <div className="border-t border-zinc-800 p-3 bg-zinc-900/80">
                              <div className="flex items-center gap-2 mb-3">
                                <MessageSquare className="h-4 w-4 text-zinc-500" />
                                <span className="text-xs font-medium text-zinc-400">Team Feedback</span>
                              </div>
                              <CommentSection fileId={file.id} projectId={projectId} />
                            </div>
                          )}
                        </div>
                      );
                    })
                  )}
                </div>
                </CardContent>
              )}
            </Card>
          );
        })}
      </div>
    </div>
  );
}