import React, { useState } from "react";
import { base44 } from "@/api/base44Client";
import { useQuery } from "@tanstack/react-query";
import { useAppContext } from "@/components/contexts/AppContext";
import {
  Sparkles,
  Calendar,
  TrendingUp,
  FileText,
  Lightbulb,
  Clock,
  Send,
  Loader2
} from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { toast } from "sonner";
import { cn } from "@/lib/utils";

const AI_FEATURES = [
  {
    id: "post_ideas",
    title: "Generate Post Ideas",
    icon: Lightbulb,
    color: "text-yellow-500",
    prompt: "based on recent releases and upcoming events"
  },
  {
    id: "optimize_schedule",
    title: "Optimize Posting Schedule",
    icon: Clock,
    color: "text-blue-500",
    prompt: "for maximum engagement across platforms"
  },
  {
    id: "analyze_performance",
    title: "Analyze Post Performance",
    icon: TrendingUp,
    color: "text-green-500",
    prompt: "and suggest improvements"
  },
  {
    id: "press_release",
    title: "Draft Press Release",
    icon: FileText,
    color: "text-purple-500",
    prompt: "based on artist bio and branding"
  }
];

export default function AIMarketingAssistant({ artistId }) {
  const [isGenerating, setIsGenerating] = useState(false);
  const [selectedFeature, setSelectedFeature] = useState(null);
  const [customPrompt, setCustomPrompt] = useState("");
  const [response, setResponse] = useState("");

  const { data: artist } = useQuery({
    queryKey: ["artist", artistId],
    queryFn: () => base44.entities.Artist.filter({ id: artistId }),
    select: (data) => data[0],
    enabled: !!artistId,
  });

  const { data: projects = [] } = useQuery({
    queryKey: ["artistProjects", artistId],
    queryFn: () => base44.entities.Project.filter({ artist_id: artistId }),
    enabled: !!artistId,
  });

  const { data: events = [] } = useQuery({
    queryKey: ["artistEvents", artistId],
    queryFn: () => base44.entities.CalendarEvent.filter({ artist_id: artistId }),
    enabled: !!artistId,
  });

  const { data: posts = [] } = useQuery({
    queryKey: ["socialPosts", artistId],
    queryFn: () => base44.entities.SocialMediaPost.filter({ artist_id: artistId }),
    enabled: !!artistId,
  });

  const { data: brandProfile } = useQuery({
    queryKey: ["brandProfile", artistId],
    queryFn: () => base44.entities.BrandProfile.filter({ artist_id: artistId }),
    select: (data) => data[0],
    enabled: !!artistId,
  });

  const generateResponse = async (featureId) => {
    setIsGenerating(true);
    setSelectedFeature(featureId);
    setResponse("");

    try {
      let prompt = "";
      const artistName = artist?.stage_name || "the artist";
      const recentReleases = projects
        .filter(p => p.status === "RELEASED")
        .slice(0, 3)
        .map(p => p.name)
        .join(", ");
      const upcomingEvents = events
        .filter(e => new Date(e.start_datetime) > new Date())
        .slice(0, 3)
        .map(e => `${e.title} on ${new Date(e.start_datetime).toLocaleDateString()}`)
        .join(", ");

      switch (featureId) {
        case "post_ideas":
          prompt = `Generate 5 creative social media post ideas for ${artistName}, a ${artist?.primary_genre || "music"} artist.

Recent releases: ${recentReleases || "None yet"}
Upcoming events: ${upcomingEvents || "None scheduled"}
Brand tone: ${brandProfile?.tone_of_voice?.join(", ") || "authentic and engaging"}

For each idea, provide:
1. Post concept
2. Best platform (Instagram/TikTok/Twitter)
3. Suggested caption (brief)
4. Content type (photo/video/story)

Make the ideas creative, on-brand, and engagement-focused.`;
          break;

        case "optimize_schedule":
          prompt = `Analyze optimal posting schedule for ${artistName}.

Current posting stats:
- Total posts: ${posts.length}
- Platforms used: ${[...new Set(posts.map(p => p.platform))].join(", ") || "None"}

Provide recommendations for:
1. Best days of the week to post
2. Optimal times for each platform (Instagram, TikTok, Twitter)
3. Posting frequency per platform
4. Content distribution strategy
5. Engagement maximization tips

Base recommendations on music industry best practices and platform algorithms.`;
          break;

        case "analyze_performance":
          const postedContent = posts.filter(p => p.status === "posted");
          prompt = `Analyze social media performance for ${artistName}.

Posted content: ${postedContent.length} posts
Platforms: ${[...new Set(postedContent.map(p => p.platform))].join(", ") || "Not enough data"}

Provide insights on:
1. Content performance patterns
2. What's working well
3. Areas for improvement
4. Platform-specific recommendations
5. Content mix optimization (promotional vs. personal vs. behind-the-scenes)

Give actionable, specific advice to improve engagement and reach.`;
          break;

        case "press_release":
          prompt = `Draft a professional press release for ${artistName}.

Artist info:
- Name: ${artistName}
- Genre: ${artist?.primary_genre || "Music"}
- Bio: ${artist?.bio || "Emerging artist"}
- Recent releases: ${recentReleases || "Upcoming"}

Create a press release that includes:
1. Compelling headline
2. Opening paragraph with key news hook
3. Artist background and achievements
4. Quote from the artist
5. Call to action
6. Contact information section

Make it professional, newsworthy, and ready to send to media outlets.`;
          break;

        default:
          prompt = customPrompt;
      }

      const result = await base44.integrations.Core.InvokeLLM({
        prompt: prompt,
      });

      setResponse(result);
      toast.success("Analysis complete!");
    } catch (error) {
      toast.error("Failed to generate response");
      console.error(error);
    } finally {
      setIsGenerating(false);
    }
  };

  const handleCustomPrompt = async () => {
    if (!customPrompt.trim()) return;
    
    setIsGenerating(true);
    setSelectedFeature("custom");
    setResponse("");

    try {
      const prompt = `You are a marketing assistant for ${artist?.stage_name || "a music artist"}.
      
Artist context:
- Genre: ${artist?.primary_genre || "Music"}
- Bio: ${artist?.bio || "Emerging artist"}
- Brand tone: ${brandProfile?.tone_of_voice?.join(", ") || "authentic"}

User request: ${customPrompt}

Provide helpful, actionable marketing advice and content suggestions.`;

      const result = await base44.integrations.Core.InvokeLLM({
        prompt: prompt,
      });

      setResponse(result);
      toast.success("Response generated!");
    } catch (error) {
      toast.error("Failed to generate response");
    } finally {
      setIsGenerating(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-lg font-semibold text-white">AI Marketing Assistant</h2>
        <p className="text-sm text-zinc-500 mt-1">Get AI-powered insights and content suggestions</p>
      </div>

      {/* Quick Actions */}
      <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {AI_FEATURES.map((feature) => (
          <Card
            key={feature.id}
            className={cn(
              "bg-zinc-900/50 border-zinc-800 hover:border-zinc-700 transition-all cursor-pointer",
              selectedFeature === feature.id && "border-amber-500/50 bg-zinc-800/50"
            )}
            onClick={() => generateResponse(feature.id)}
          >
            <CardContent className="p-4">
              <div className="flex flex-col items-center text-center gap-3">
                <div className="p-3 rounded-lg bg-zinc-800">
                  <feature.icon className={cn("h-6 w-6", feature.color)} />
                </div>
                <div>
                  <p className="font-medium text-white text-sm">{feature.title}</p>
                  <p className="text-xs text-zinc-500 mt-1">{feature.prompt}</p>
                </div>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      {/* Custom Prompt */}
      <Card className="bg-zinc-900/50 border-zinc-800">
        <CardHeader>
          <CardTitle className="text-white text-base flex items-center gap-2">
            <Sparkles className="h-5 w-5 text-amber-500" />
            Ask Anything
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          <Textarea
            value={customPrompt}
            onChange={(e) => setCustomPrompt(e.target.value)}
            placeholder="Ask me anything about marketing strategy, content ideas, campaign planning..."
            className="bg-zinc-800 border-zinc-700 text-white min-h-24"
          />
          <Button
            onClick={handleCustomPrompt}
            disabled={!customPrompt.trim() || isGenerating}
            className="bg-amber-500 hover:bg-amber-600 text-black w-full"
          >
            {isGenerating ? (
              <>
                <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                Generating...
              </>
            ) : (
              <>
                <Send className="h-4 w-4 mr-2" />
                Get AI Response
              </>
            )}
          </Button>
        </CardContent>
      </Card>

      {/* Response Display */}
      {(response || isGenerating) && (
        <Card className="bg-zinc-900/50 border-zinc-800">
          <CardHeader>
            <CardTitle className="text-white text-base flex items-center gap-2">
              <Sparkles className="h-5 w-5 text-amber-500" />
              AI Response
            </CardTitle>
          </CardHeader>
          <CardContent>
            {isGenerating ? (
              <div className="flex items-center justify-center py-12">
                <Loader2 className="h-8 w-8 animate-spin text-amber-500" />
              </div>
            ) : (
              <div className="prose prose-invert prose-sm max-w-none">
                <pre className="whitespace-pre-wrap text-zinc-300 font-sans text-sm leading-relaxed">
                  {response}
                </pre>
              </div>
            )}
          </CardContent>
        </Card>
      )}
    </div>
  );
}