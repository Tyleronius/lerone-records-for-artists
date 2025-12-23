import React, { useState, useRef, useEffect } from "react";
import { base44 } from "@/api/base44Client";
import { useQuery } from "@tanstack/react-query";
import {
  Sparkles,
  Send,
  Upload,
  X,
  Loader2,
  AlertCircle,
  CheckCircle2,
  TrendingUp,
  Eye,
  Lightbulb
} from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

const FEEDBACK_CATEGORIES = [
  { value: "social_media", label: "Social Media Content", icon: Eye },
  { value: "mix_master", label: "Mix/Master Quality", icon: TrendingUp },
  { value: "music_video", label: "Music Video", icon: Eye },
  { value: "branding", label: "Branding & Visual Identity", icon: Sparkles },
  { value: "biography", label: "Artist Biography", icon: Lightbulb },
  { value: "general", label: "General Feedback", icon: AlertCircle },
];

export default function AIFeedback() {
  const [selectedArtist, setSelectedArtist] = useState("");
  const [category, setCategory] = useState("social_media");
  const [messages, setMessages] = useState([]);
  const [inputMessage, setInputMessage] = useState("");
  const [uploadedFiles, setUploadedFiles] = useState([]);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const messagesEndRef = useRef(null);
  const fileInputRef = useRef(null);

  const [user, setUser] = useState(null);
  const [permissions, setPermissions] = useState(null);

  useEffect(() => {
    loadUserAndPermissions();
  }, []);

  const loadUserAndPermissions = async () => {
    try {
      const userData = await base44.auth.me();
      setUser(userData);

      const orgMemberships = await base44.entities.OrganizationMembership.filter({
        user_id: userData.id,
        status: "active"
      });
      const artistMemberships = await base44.entities.ArtistMembership.filter({
        user_id: userData.id,
        status: "active"
      });

      const isOrgAdmin = orgMemberships.some(m => m.role === "Owner" || m.role === "Admin");
      const accessibleArtistIds = isOrgAdmin ? "all" : artistMemberships.map(m => m.artist_id);

      setPermissions({ isOrgAdmin, accessibleArtistIds, isBandMember: isOrgAdmin || artistMemberships.length > 0 });
    } catch (e) {
      console.log("Not logged in");
    }
  };

  const isAdmin = permissions?.isOrgAdmin || false;
  const userArtistIds = permissions?.accessibleArtistIds === "all" ? [] : (permissions?.accessibleArtistIds || []);
  const isBandMember = permissions?.isBandMember || false;

  const { data: artists = [] } = useQuery({
    queryKey: ["artists", userArtistIds],
    queryFn: async () => {
      const allArtists = await base44.entities.Artist.list();
      return isAdmin ? allArtists : allArtists.filter(a => userArtistIds.includes(a.id));
    },
    enabled: !!user,
  });

  useEffect(() => {
    if (artists.length > 0 && !selectedArtist) {
      setSelectedArtist(artists[0].id);
    }
  }, [artists]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  const getCategoryPrompt = (cat) => {
    const prompts = {
      social_media: `You are a brutally honest social media consultant for music artists. Analyze the content with extreme attention to detail. Be CRITICAL and DIRECT. Point out:
- What's working and what's NOT
- Engagement problems and why they exist
- Content that feels inauthentic or forced
- Missed opportunities
- Specific actionable improvements
Don't sugarcoat - artists need real talk to grow.`,
      
      mix_master: `You are a veteran audio engineer with 20+ years experience. Be RUTHLESSLY HONEST about the mix/master quality. Listen critically and point out:
- Frequency imbalances and muddiness
- Compression issues (over/under)
- Stereo width problems
- Harsh frequencies or sibilance
- Comparison to professional releases
- What's holding it back from radio/streaming quality
Be specific with frequencies and technical details. Don't be gentle - they need to know the truth.`,
      
      music_video: `You are a music video director and critic. Be HARSH but constructive. Analyze:
- Visual storytelling and concept strength
- Production value and cinematography
- Editing pace and flow
- Color grading and aesthetic choices
- Performance and authenticity
- What makes it memorable or forgettable
- Comparison to successful videos in the genre
Tell them what's really working and what's not.`,
      
      branding: `You are a brand strategist for music artists. Be BLUNT about their brand identity. Critique:
- Visual consistency and coherence
- Whether the brand matches the music
- Logo, colors, typography choices
- Social media aesthetic alignment
- What message they're actually sending vs. what they think
- Areas that look amateur or unprofessional
Give them the hard truth about their brand.`,
      
      biography: `You are a music journalist and A&R consultant. Be HONEST about their artist bio. Critique:
- Whether it's boring or compelling
- Clichés and overused phrases
- Missing crucial information
- Tone and voice authenticity
- Length and readability
- Hook and opening strength
- What makes them different (or doesn't)
Don't hold back - bios need to stand out.`,
      
      general: `You are a music industry veteran consultant. Be HONEST, CRITICAL, and CONSTRUCTIVE. Give real feedback that artists actually need to hear, not what they want to hear. Be specific and actionable.`
    };
    return prompts[cat] || prompts.general;
  };

  const handleFileUpload = async (e) => {
    const files = Array.from(e.target.files);
    const newFiles = [];

    for (const file of files) {
      try {
        const { file_url } = await base44.integrations.Core.UploadFile({ file });
        newFiles.push({ name: file.name, url: file_url });
      } catch (error) {
        console.error("Upload failed:", error);
      }
    }

    setUploadedFiles([...uploadedFiles, ...newFiles]);
  };

  const removeFile = (index) => {
    setUploadedFiles(uploadedFiles.filter((_, i) => i !== index));
  };

  const sendMessage = async () => {
    if (!inputMessage.trim() && uploadedFiles.length === 0) return;

    const userMessage = {
      role: "user",
      content: inputMessage || "Please analyze the uploaded content.",
      files: [...uploadedFiles],
      timestamp: new Date().toISOString()
    };

    setMessages([...messages, userMessage]);
    setInputMessage("");
    setIsAnalyzing(true);

    try {
      const artist = artists.find(a => a.id === selectedArtist);
      const contextPrompt = `
${getCategoryPrompt(category)}

Artist Context:
- Name: ${artist?.stage_name || "Unknown"}
- Genre: ${artist?.primary_genre || "Not specified"}
- Current Stage: ${artist?.status || "Unknown"}

User's Request: ${inputMessage || "Analyze the uploaded content"}

Provide CRITICAL, HONEST, and ACTIONABLE feedback. Be direct and specific. Rate the content 1-10 and explain why.
`;

      const response = await base44.integrations.Core.InvokeLLM({
        prompt: contextPrompt,
        file_urls: uploadedFiles.map(f => f.url),
        response_json_schema: {
          type: "object",
          properties: {
            overall_rating: { type: "number" },
            summary: { type: "string" },
            strengths: { 
              type: "array",
              items: { type: "string" }
            },
            critical_issues: {
              type: "array", 
              items: { type: "string" }
            },
            actionable_improvements: {
              type: "array",
              items: { type: "string" }
            },
            industry_comparison: { type: "string" },
            next_steps: {
              type: "array",
              items: { type: "string" }
            }
          }
        }
      });

      const aiMessage = {
        role: "assistant",
        content: response,
        timestamp: new Date().toISOString()
      };

      setMessages(prev => [...prev, aiMessage]);
      setUploadedFiles([]);

      // Save to database
      await base44.entities.AIFeedback.create({
        artist_id: selectedArtist,
        category,
        content_description: inputMessage,
        file_urls: uploadedFiles.map(f => f.url),
        feedback: JSON.stringify(response),
        rating: response.overall_rating || 5,
        suggestions: response.actionable_improvements || [],
        status: "completed"
      });

    } catch (error) {
      console.error("Analysis failed:", error);
      setMessages(prev => [...prev, {
        role: "error",
        content: "Failed to analyze. Please try again.",
        timestamp: new Date().toISOString()
      }]);
    } finally {
      setIsAnalyzing(false);
    }
  };

  const CategoryIcon = FEEDBACK_CATEGORIES.find(c => c.value === category)?.icon || AlertCircle;

  if (!isBandMember) {
    return (
      <div className="flex items-center justify-center min-h-96">
        <div className="text-center">
          <Sparkles className="h-16 w-16 text-zinc-700 mx-auto mb-4" />
          <h2 className="text-xl font-semibold text-white mb-2">Access Restricted</h2>
          <p className="text-zinc-500">You need to be assigned to an artist to access AI feedback.</p>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6 max-w-5xl mx-auto">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold text-white tracking-tight flex items-center gap-3">
            <Sparkles className="h-8 w-8 text-amber-500" />
            AI Feedback Lab
          </h1>
          <p className="text-zinc-500 mt-1">Brutally honest, constructive criticism for artist development</p>
        </div>
      </div>

      {/* Artist & Category Selectors */}
      <Card className="bg-zinc-900/50 border-zinc-800">
        <CardContent className="p-4">
          <div className="grid sm:grid-cols-2 gap-4">
            <div className="space-y-2">
              <label className="text-sm text-zinc-400">Artist</label>
              <Select value={selectedArtist} onValueChange={setSelectedArtist}>
                <SelectTrigger className="bg-zinc-800 border-zinc-700 text-white">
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
            <div className="space-y-2">
              <label className="text-sm text-zinc-400">Feedback Category</label>
              <Select value={category} onValueChange={setCategory}>
                <SelectTrigger className="bg-zinc-800 border-zinc-700 text-white">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent className="bg-zinc-900 border-zinc-800">
                  {FEEDBACK_CATEGORIES.map((cat) => {
                    const Icon = cat.icon;
                    return (
                      <SelectItem key={cat.value} value={cat.value} className="text-zinc-300">
                        <div className="flex items-center gap-2">
                          <Icon className="h-4 w-4" />
                          {cat.label}
                        </div>
                      </SelectItem>
                    );
                  })}
                </SelectContent>
              </Select>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Chat Interface */}
      <Card className="bg-zinc-900/50 border-zinc-800">
        <CardHeader className="border-b border-zinc-800">
          <CardTitle className="text-white flex items-center gap-2">
            <CategoryIcon className="h-5 w-5 text-amber-500" />
            {FEEDBACK_CATEGORIES.find(c => c.value === category)?.label}
          </CardTitle>
        </CardHeader>
        <CardContent className="p-0">
          {/* Messages */}
          <div className="h-[500px] overflow-y-auto p-4 space-y-4">
            {messages.length === 0 ? (
              <div className="flex flex-col items-center justify-center h-full text-center">
                <Sparkles className="h-16 w-16 text-zinc-700 mb-4" />
                <h3 className="text-lg font-semibold text-white mb-2">Ready for Honest Feedback</h3>
                <p className="text-zinc-500 max-w-md">
                  Upload your content and describe what you need feedback on. 
                  The AI will give you critical, actionable insights.
                </p>
              </div>
            ) : (
              messages.map((msg, index) => (
                <div
                  key={index}
                  className={cn(
                    "flex gap-3",
                    msg.role === "user" ? "justify-end" : "justify-start"
                  )}
                >
                  {msg.role === "assistant" && (
                    <div className="w-8 h-8 rounded-full bg-gradient-to-br from-amber-500 to-orange-500 flex items-center justify-center flex-shrink-0">
                      <Sparkles className="h-4 w-4 text-white" />
                    </div>
                  )}
                  
                  <div
                    className={cn(
                      "max-w-[80%] rounded-2xl p-4",
                      msg.role === "user"
                        ? "bg-amber-500 text-black"
                        : msg.role === "error"
                        ? "bg-red-500/20 text-red-400 border border-red-500/30"
                        : "bg-zinc-800 text-zinc-100"
                    )}
                  >
                    {msg.role === "user" ? (
                      <div>
                        <p className="text-sm">{msg.content}</p>
                        {msg.files?.length > 0 && (
                          <div className="mt-2 space-y-1">
                            {msg.files.map((file, i) => (
                              <div key={i} className="text-xs opacity-80 flex items-center gap-1">
                                <Upload className="h-3 w-3" />
                                {file.name}
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    ) : msg.role === "error" ? (
                      <p className="text-sm">{msg.content}</p>
                    ) : (
                      <div className="space-y-4">
                        {/* Rating */}
                        <div className="flex items-center gap-2">
                          <span className="text-2xl font-bold text-amber-500">
                            {msg.content.overall_rating || 0}/10
                          </span>
                          <span className="text-xs text-zinc-400">Overall Rating</span>
                        </div>

                        {/* Summary */}
                        {msg.content.summary && (
                          <div>
                            <h4 className="text-sm font-semibold mb-1 text-white">Summary</h4>
                            <p className="text-sm text-zinc-300">{msg.content.summary}</p>
                          </div>
                        )}

                        {/* Strengths */}
                        {msg.content.strengths?.length > 0 && (
                          <div>
                            <h4 className="text-sm font-semibold mb-2 text-green-400 flex items-center gap-1">
                              <CheckCircle2 className="h-4 w-4" />
                              What's Working
                            </h4>
                            <ul className="space-y-1 text-sm text-zinc-300">
                              {msg.content.strengths.map((s, i) => (
                                <li key={i}>• {s}</li>
                              ))}
                            </ul>
                          </div>
                        )}

                        {/* Critical Issues */}
                        {msg.content.critical_issues?.length > 0 && (
                          <div>
                            <h4 className="text-sm font-semibold mb-2 text-red-400 flex items-center gap-1">
                              <AlertCircle className="h-4 w-4" />
                              Critical Issues
                            </h4>
                            <ul className="space-y-1 text-sm text-zinc-300">
                              {msg.content.critical_issues.map((i, idx) => (
                                <li key={idx}>• {i}</li>
                              ))}
                            </ul>
                          </div>
                        )}

                        {/* Actionable Improvements */}
                        {msg.content.actionable_improvements?.length > 0 && (
                          <div>
                            <h4 className="text-sm font-semibold mb-2 text-amber-400 flex items-center gap-1">
                              <Lightbulb className="h-4 w-4" />
                              How to Improve
                            </h4>
                            <ul className="space-y-1 text-sm text-zinc-300">
                              {msg.content.actionable_improvements.map((imp, i) => (
                                <li key={i}>• {imp}</li>
                              ))}
                            </ul>
                          </div>
                        )}

                        {/* Industry Comparison */}
                        {msg.content.industry_comparison && (
                          <div className="p-3 rounded-lg bg-zinc-900/50 border border-zinc-700">
                            <h4 className="text-sm font-semibold mb-1 text-blue-400">Industry Standard</h4>
                            <p className="text-sm text-zinc-300">{msg.content.industry_comparison}</p>
                          </div>
                        )}

                        {/* Next Steps */}
                        {msg.content.next_steps?.length > 0 && (
                          <div>
                            <h4 className="text-sm font-semibold mb-2 text-white">Next Steps</h4>
                            <ol className="space-y-1 text-sm text-zinc-300 list-decimal list-inside">
                              {msg.content.next_steps.map((step, i) => (
                                <li key={i}>{step}</li>
                              ))}
                            </ol>
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                </div>
              ))
            )}

            {isAnalyzing && (
              <div className="flex gap-3 justify-start">
                <div className="w-8 h-8 rounded-full bg-gradient-to-br from-amber-500 to-orange-500 flex items-center justify-center">
                  <Loader2 className="h-4 w-4 text-white animate-spin" />
                </div>
                <div className="bg-zinc-800 rounded-2xl p-4">
                  <p className="text-sm text-zinc-400">Analyzing content...</p>
                </div>
              </div>
            )}

            <div ref={messagesEndRef} />
          </div>

          {/* Input Area */}
          <div className="border-t border-zinc-800 p-4 space-y-3">
            {/* Uploaded Files */}
            {uploadedFiles.length > 0 && (
              <div className="flex flex-wrap gap-2">
                {uploadedFiles.map((file, index) => (
                  <Badge
                    key={index}
                    variant="outline"
                    className="border-zinc-700 text-zinc-300 flex items-center gap-2 pr-1"
                  >
                    {file.name}
                    <button
                      onClick={() => removeFile(index)}
                      className="hover:bg-zinc-700 rounded p-0.5"
                    >
                      <X className="h-3 w-3" />
                    </button>
                  </Badge>
                ))}
              </div>
            )}

            {/* Input */}
            <div className="flex gap-2">
              <input
                ref={fileInputRef}
                type="file"
                multiple
                onChange={handleFileUpload}
                className="hidden"
                accept="image/*,video/*,audio/*,.pdf"
              />
              <Button
                variant="outline"
                size="icon"
                onClick={() => fileInputRef.current?.click()}
                className="border-zinc-700 text-zinc-400 hover:text-white flex-shrink-0"
              >
                <Upload className="h-4 w-4" />
              </Button>
              <Textarea
                value={inputMessage}
                onChange={(e) => setInputMessage(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && !e.shiftKey) {
                    e.preventDefault();
                    sendMessage();
                  }
                }}
                placeholder="Describe what you need feedback on..."
                className="bg-zinc-800 border-zinc-700 text-white resize-none"
                rows={2}
              />
              <Button
                onClick={sendMessage}
                disabled={isAnalyzing || (!inputMessage.trim() && uploadedFiles.length === 0)}
                className="bg-gradient-to-r from-amber-500 to-orange-500 hover:from-amber-600 hover:to-orange-600 text-black flex-shrink-0"
                size="icon"
              >
                <Send className="h-4 w-4" />
              </Button>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}