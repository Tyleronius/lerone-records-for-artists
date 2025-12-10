import React, { useState, useEffect } from "react";
import { base44 } from "@/api/base44Client";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import {
  Sparkles,
  Upload,
  Send,
  Loader2,
  MessageSquare,
  Star,
  AlertCircle,
  CheckCircle2,
  TrendingUp,
  Camera,
  Music,
  Palette,
  FileText,
  Instagram
} from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Textarea } from "@/components/ui/textarea";
import { Progress } from "@/components/ui/progress";
import { ScrollArea } from "@/components/ui/scroll-area";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";
import { toast } from "sonner";

const CATEGORIES = [
  { value: "social_media", label: "Social Media Content", icon: Instagram },
  { value: "mix_master", label: "Mix & Master", icon: Music },
  { value: "music_video", label: "Music Video", icon: Camera },
  { value: "branding", label: "Branding & Visuals", icon: Palette },
  { value: "biography", label: "Biography / Press", icon: FileText },
  { value: "general", label: "General Feedback", icon: MessageSquare },
];

export default function AIFeedback() {
  const [selectedArtistId, setSelectedArtistId] = useState("");
  const [category, setCategory] = useState("social_media");
  const [description, setDescription] = useState("");
  const [uploadedFiles, setUploadedFiles] = useState([]);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [currentFeedback, setCurrentFeedback] = useState(null);
  const [conversationHistory, setConversationHistory] = useState([]);

  const queryClient = useQueryClient();

  const { data: artists = [] } = useQuery({
    queryKey: ["artists"],
    queryFn: () => base44.entities.Artist.list(),
  });

  const { data: feedbackHistory = [] } = useQuery({
    queryKey: ["feedbackHistory"],
    queryFn: () => base44.entities.AIFeedback.list("-created_date", 20),
  });

  useEffect(() => {
    if (artists.length > 0 && !selectedArtistId) {
      setSelectedArtistId(artists[0].id);
    }
  }, [artists]);

  const selectedArtist = artists.find(a => a.id === selectedArtistId);
  const categoryData = CATEGORIES.find(c => c.value === category);

  const handleFileUpload = async (e) => {
    const files = Array.from(e.target.files);
    const uploadPromises = files.map(async (file) => {
      const { file_url } = await base44.integrations.Core.UploadFile({ file });
      return { name: file.name, url: file_url };
    });
    const uploaded = await Promise.all(uploadPromises);
    setUploadedFiles([...uploadedFiles, ...uploaded]);
    toast.success(`${files.length} file(s) uploaded`);
  };

  const analyzeContent = async () => {
    if (!description.trim()) {
      toast.error("Please provide a description");
      return;
    }

    setIsAnalyzing(true);
    try {
      const contextPrompt = getCategoryPrompt(category);
      const fileContext = uploadedFiles.length > 0 
        ? `\n\nAttached files for reference: ${uploadedFiles.map(f => f.name).join(", ")}`
        : "";

      const response = await base44.integrations.Core.InvokeLLM({
        prompt: `${contextPrompt}

Artist: ${selectedArtist?.stage_name || "Unknown Artist"}
Genre: ${selectedArtist?.primary_genre || "Not specified"}
Category: ${categoryData?.label}

Content Description:
${description}
${fileContext}

Provide BRUTALLY HONEST, CRITICAL, and CONSTRUCTIVE feedback. Don't sugarcoat anything. 
Be specific about what's working and what's not. Rate on a scale of 1-10 and explain why.
Give actionable, detailed suggestions for improvement.`,
        response_json_schema: {
          type: "object",
          properties: {
            rating: { type: "number" },
            overall_feedback: { type: "string" },
            strengths: { type: "array", items: { type: "string" } },
            weaknesses: { type: "array", items: { type: "string" } },
            suggestions: { type: "array", items: { type: "string" } },
            industry_comparison: { type: "string" }
          }
        },
        file_urls: uploadedFiles.map(f => f.url)
      });

      const feedback = {
        ...response,
        category,
        description,
        files: uploadedFiles
      };

      setCurrentFeedback(feedback);
      setConversationHistory([...conversationHistory, {
        role: "user",
        content: description,
        files: uploadedFiles
      }, {
        role: "assistant",
        content: feedback
      }]);

      // Save to database
      await base44.entities.AIFeedback.create({
        artist_id: selectedArtistId,
        category,
        content_description: description,
        file_urls: uploadedFiles.map(f => f.url),
        feedback: response.overall_feedback,
        rating: response.rating,
        suggestions: response.suggestions,
        status: "completed"
      });

      queryClient.invalidateQueries({ queryKey: ["feedbackHistory"] });
      setDescription("");
      setUploadedFiles([]);
    } catch (error) {
      console.error("Error analyzing:", error);
      toast.error("Failed to analyze content");
    } finally {
      setIsAnalyzing(false);
    }
  };

  const getCategoryPrompt = (cat) => {
    const prompts = {
      social_media: "You are a ruthless social media consultant for music artists. Analyze social media content with brutal honesty. Focus on engagement potential, content quality, branding consistency, caption effectiveness, visual appeal, and platform optimization.",
      mix_master: "You are a critically acclaimed mixing and mastering engineer. Be unforgiving about technical quality. Analyze frequency balance, dynamics, stereo field, clarity, loudness, and overall polish. Compare to industry standards.",
      music_video: "You are an award-winning music video director and critic. Be harsh about creative vision, production quality, pacing, story coherence, visual aesthetics, and how well it represents the artist's brand.",
      branding: "You are a brand strategist for major record labels. Be critical about visual identity, consistency, uniqueness, market positioning, and whether the branding will help the artist stand out or blend in.",
      biography: "You are a music journalist and A&R executive. Be honest about whether this bio would make anyone care. Analyze storytelling, compelling narrative, authenticity, and marketability.",
      general: "You are an experienced music industry consultant. Provide honest, critical analysis from an industry professional's perspective."
    };
    return prompts[cat] || prompts.general;
  };

  const getRatingColor = (rating) => {
    if (rating >= 8) return "text-green-400";
    if (rating >= 6) return "text-[#D4AF37]";
    if (rating >= 4) return "text-orange-400";
    return "text-red-400";
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold text-white tracking-tight">AI Feedback Lab</h1>
          <p className="text-zinc-500 mt-1">Brutally honest, critical feedback for artist development</p>
        </div>
        <Select value={selectedArtistId} onValueChange={setSelectedArtistId}>
          <SelectTrigger className="w-48 bg-zinc-900 border-zinc-800 text-white">
            <SelectValue placeholder="Select artist" />
          </SelectTrigger>
          <SelectContent className="bg-zinc-900 border-zinc-800">
            {artists.map((artist) => (
              <SelectItem key={artist.id} value={artist.id} className="text-zinc-300">
                {artist.stage_name}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      <div className="grid lg:grid-cols-3 gap-6">
        {/* Input Panel */}
        <div className="lg:col-span-2 space-y-6">
          <Card className="bg-zinc-900/50 border-zinc-800">
            <CardHeader>
              <CardTitle className="text-white flex items-center gap-2">
                <Sparkles className="h-5 w-5 text-[#D4AF37]" />
                Submit for Feedback
              </CardTitle>
              <CardDescription className="text-zinc-500">
                Get honest, critical analysis from our AI consultant
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-2">
                <Label className="text-zinc-400">Category</Label>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                  {CATEGORIES.map((cat) => {
                    const Icon = cat.icon;
                    return (
                      <button
                        key={cat.value}
                        onClick={() => setCategory(cat.value)}
                        className={cn(
                          "p-3 rounded-lg border transition-all text-left",
                          category === cat.value
                            ? "border-[#D4AF37] bg-[#D4AF37]/10"
                            : "border-zinc-800 hover:border-zinc-700"
                        )}
                      >
                        <Icon className={cn(
                          "h-5 w-5 mb-2",
                          category === cat.value ? "text-[#D4AF37]" : "text-zinc-500"
                        )} />
                        <p className={cn(
                          "text-sm font-medium",
                          category === cat.value ? "text-white" : "text-zinc-400"
                        )}>
                          {cat.label}
                        </p>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="space-y-2">
                <Label className="text-zinc-400">Description / Context</Label>
                <Textarea
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder={`Describe what you want feedback on. Be specific about your goals, target audience, and any concerns you have...`}
                  className="bg-zinc-800 border-zinc-700 text-white min-h-32"
                />
              </div>

              <div className="space-y-2">
                <Label className="text-zinc-400">Upload Files (optional)</Label>
                <div className="flex flex-col gap-3">
                  <label className="flex items-center justify-center gap-2 px-4 py-8 rounded-lg border-2 border-dashed border-zinc-700 hover:border-[#D4AF37]/50 cursor-pointer transition-colors">
                    <input
                      type="file"
                      multiple
                      onChange={handleFileUpload}
                      className="hidden"
                      accept="image/*,video/*,audio/*,.pdf"
                    />
                    <Upload className="h-5 w-5 text-zinc-500" />
                    <span className="text-sm text-zinc-500">Click to upload files</span>
                  </label>
                  {uploadedFiles.length > 0 && (
                    <div className="flex flex-wrap gap-2">
                      {uploadedFiles.map((file, i) => (
                        <Badge key={i} variant="outline" className="border-zinc-700 text-zinc-400">
                          {file.name}
                        </Badge>
                      ))}
                    </div>
                  )}
                </div>
              </div>

              <Button
                onClick={analyzeContent}
                disabled={isAnalyzing || !description.trim()}
                className="w-full bg-gradient-to-r from-[#D4AF37] to-[#C9A66C] hover:from-[#C9A66C] hover:to-[#D4AF37] text-black font-semibold"
              >
                {isAnalyzing ? (
                  <>
                    <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                    Analyzing...
                  </>
                ) : (
                  <>
                    <Sparkles className="h-4 w-4 mr-2" />
                    Get Feedback
                  </>
                )}
              </Button>
            </CardContent>
          </Card>

          {/* Current Feedback */}
          {currentFeedback && (
            <Card className="bg-zinc-900/50 border-zinc-800">
              <CardHeader>
                <div className="flex items-center justify-between">
                  <CardTitle className="text-white">AI Analysis</CardTitle>
                  <div className="flex items-center gap-2">
                    <span className="text-sm text-zinc-500">Rating:</span>
                    <span className={cn("text-3xl font-bold", getRatingColor(currentFeedback.rating))}>
                      {currentFeedback.rating}/10
                    </span>
                  </div>
                </div>
                <Progress value={currentFeedback.rating * 10} className="h-2 bg-zinc-800" />
              </CardHeader>
              <CardContent className="space-y-6">
                <div>
                  <h4 className="text-sm font-medium text-zinc-400 mb-2">Overall Feedback</h4>
                  <p className="text-zinc-300 leading-relaxed">{currentFeedback.overall_feedback}</p>
                </div>

                {currentFeedback.strengths?.length > 0 && (
                  <div>
                    <h4 className="text-sm font-medium text-zinc-400 mb-2 flex items-center gap-2">
                      <CheckCircle2 className="h-4 w-4 text-green-500" />
                      What's Working
                    </h4>
                    <ul className="space-y-2">
                      {currentFeedback.strengths.map((strength, i) => (
                        <li key={i} className="text-sm text-zinc-300 flex items-start gap-2">
                          <span className="text-green-500 mt-1">•</span>
                          <span>{strength}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}

                {currentFeedback.weaknesses?.length > 0 && (
                  <div>
                    <h4 className="text-sm font-medium text-zinc-400 mb-2 flex items-center gap-2">
                      <AlertCircle className="h-4 w-4 text-red-500" />
                      Critical Issues
                    </h4>
                    <ul className="space-y-2">
                      {currentFeedback.weaknesses.map((weakness, i) => (
                        <li key={i} className="text-sm text-zinc-300 flex items-start gap-2">
                          <span className="text-red-500 mt-1">•</span>
                          <span>{weakness}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}

                {currentFeedback.suggestions?.length > 0 && (
                  <div>
                    <h4 className="text-sm font-medium text-zinc-400 mb-2 flex items-center gap-2">
                      <TrendingUp className="h-4 w-4 text-[#D4AF37]" />
                      Action Items
                    </h4>
                    <ul className="space-y-2">
                      {currentFeedback.suggestions.map((suggestion, i) => (
                        <li key={i} className="text-sm text-zinc-300 flex items-start gap-2">
                          <span className="text-[#D4AF37] mt-1">→</span>
                          <span>{suggestion}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}

                {currentFeedback.industry_comparison && (
                  <div className="p-4 rounded-lg bg-zinc-800/50 border border-zinc-800">
                    <h4 className="text-sm font-medium text-zinc-400 mb-2">Industry Standard Comparison</h4>
                    <p className="text-sm text-zinc-300">{currentFeedback.industry_comparison}</p>
                  </div>
                )}
              </CardContent>
            </Card>
          )}
        </div>

        {/* History Panel */}
        <Card className="bg-zinc-900/50 border-zinc-800">
          <CardHeader>
            <CardTitle className="text-white">Recent Feedback</CardTitle>
          </CardHeader>
          <CardContent>
            <ScrollArea className="h-[600px] pr-4">
              {feedbackHistory.length === 0 ? (
                <div className="text-center py-12">
                  <MessageSquare className="h-12 w-12 text-zinc-700 mx-auto mb-3" />
                  <p className="text-sm text-zinc-500">No feedback history yet</p>
                </div>
              ) : (
                <div className="space-y-3">
                  {feedbackHistory.map((item) => {
                    const cat = CATEGORIES.find(c => c.value === item.category);
                    return (
                      <div
                        key={item.id}
                        className="p-3 rounded-lg bg-zinc-800/50 border border-zinc-800 hover:border-zinc-700 transition-colors cursor-pointer"
                        onClick={() => setCurrentFeedback({
                          rating: item.rating,
                          overall_feedback: item.feedback,
                          suggestions: item.suggestions || []
                        })}
                      >
                        <div className="flex items-start justify-between mb-2">
                          <Badge className="bg-zinc-700 text-zinc-300 text-xs">
                            {cat?.label || item.category}
                          </Badge>
                          <span className={cn("text-lg font-bold", getRatingColor(item.rating))}>
                            {item.rating}/10
                          </span>
                        </div>
                        <p className="text-sm text-zinc-400 line-clamp-2">{item.content_description}</p>
                        <p className="text-xs text-zinc-600 mt-2">
                          {item.created_date && new Date(item.created_date).toLocaleDateString()}
                        </p>
                      </div>
                    );
                  })}
                </div>
              )}
            </ScrollArea>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}