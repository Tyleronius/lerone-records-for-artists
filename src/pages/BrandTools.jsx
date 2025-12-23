import React, { useState, useEffect } from "react";
import { base44 } from "@/api/base44Client";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import {
  Sparkles,
  Palette,
  Lightbulb,
  MessageCircle,
  FileText,
  Music,
  Loader2,
  Copy,
  Check,
  RefreshCw
} from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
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
import { toast } from "sonner";

export default function BrandTools() {
  const urlParams = new URLSearchParams(window.location.search);
  const defaultTab = urlParams.get("tab") || "brand";
  
  const [selectedArtistId, setSelectedArtistId] = useState("");
  const [isGenerating, setIsGenerating] = useState(false);
  const [copiedIndex, setCopiedIndex] = useState(null);
  
  // Form states
  const [brandInputs, setBrandInputs] = useState({
    genre: "",
    influences: "",
    description: ""
  });
  const [contentInputs, setContentInputs] = useState({
    focus: "",
    platform: "all"
  });
  const [captionInputs, setCaptionInputs] = useState({
    description: "",
    platform: "instagram"
  });
  const [bioInputs, setBioInputs] = useState({
    story: "",
    accomplishments: "",
    vibe: ""
  });
  const [lyricInputs, setLyricInputs] = useState({
    theme: "",
    mood: "",
    reference_lines: ""
  });
  
  // Generated content
  const [generatedBrand, setGeneratedBrand] = useState(null);
  const [generatedContent, setGeneratedContent] = useState([]);
  const [generatedCaptions, setGeneratedCaptions] = useState([]);
  const [generatedBios, setGeneratedBios] = useState(null);
  const [generatedLyrics, setGeneratedLyrics] = useState(null);

  const queryClient = useQueryClient();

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

      setPermissions({ isOrgAdmin, accessibleArtistIds });
    } catch (e) {
      console.log("Not logged in");
    }
  };

  const isAdmin = permissions?.isOrgAdmin || false;
  const userArtistIds = permissions?.accessibleArtistIds === "all" ? [] : (permissions?.accessibleArtistIds || []);
  const isBandMember = isAdmin || (Array.isArray(userArtistIds) && userArtistIds.length > 0);

  const { data: artists = [] } = useQuery({
    queryKey: ["artists", userArtistIds],
    queryFn: async () => {
      const allArtists = await base44.entities.Artist.list();
      return isAdmin ? allArtists : allArtists.filter(a => userArtistIds.includes(a.id));
    },
    enabled: !!user,
  });

  const { data: brandProfiles = [] } = useQuery({
    queryKey: ["brandProfiles"],
    queryFn: () => base44.entities.BrandProfile.list(),
  });

  useEffect(() => {
    if (artists.length > 0 && !selectedArtistId) {
      setSelectedArtistId(artists[0].id);
    }
  }, [artists]);

  const selectedArtist = artists.find(a => a.id === selectedArtistId);
  const existingProfile = brandProfiles.find(p => p.artist_id === selectedArtistId);

  const saveBrandProfileMutation = useMutation({
    mutationFn: async (data) => {
      if (existingProfile) {
        return base44.entities.BrandProfile.update(existingProfile.id, data);
      } else {
        return base44.entities.BrandProfile.create({ ...data, artist_id: selectedArtistId });
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["brandProfiles"] });
      toast.success("Brand profile saved!");
    },
  });

  const copyToClipboard = (text, index) => {
    navigator.clipboard.writeText(text);
    setCopiedIndex(index);
    setTimeout(() => setCopiedIndex(null), 2000);
  };

  const generateBrandProfile = async () => {
    setIsGenerating(true);
    try {
      const response = await base44.integrations.Core.InvokeLLM({
        prompt: `Generate a comprehensive brand profile for a music artist with the following details:
        
Artist Name: ${selectedArtist?.stage_name || "Unknown"}
Genre: ${brandInputs.genre || selectedArtist?.primary_genre || "Not specified"}
Influences: ${brandInputs.influences}
Description: ${brandInputs.description || selectedArtist?.bio || "Not provided"}

Create a professional brand profile including:
1. A compelling brand summary (2 paragraphs)
2. Tone of voice descriptors (5 bullet points)
3. Visual keywords for branding (15 words/phrases)
4. Target audience description
5. Color palette suggestions (5 hex codes)
6. Tagline ideas (5 options)`,
        response_json_schema: {
          type: "object",
          properties: {
            brand_summary: { type: "string" },
            tone_of_voice: { type: "array", items: { type: "string" } },
            visual_keywords: { type: "array", items: { type: "string" } },
            target_audience: { type: "string" },
            color_palette: { type: "array", items: { type: "string" } },
            tagline_ideas: { type: "array", items: { type: "string" } }
          }
        }
      });
      setGeneratedBrand(response);
    } catch (error) {
      console.error("Error generating brand profile:", error);
      toast.error("Failed to generate brand profile");
    } finally {
      setIsGenerating(false);
    }
  };

  const generateContentIdeas = async () => {
    setIsGenerating(true);
    try {
      const response = await base44.integrations.Core.InvokeLLM({
        prompt: `Generate content ideas for a music artist:
        
Artist: ${selectedArtist?.stage_name}
Genre: ${selectedArtist?.primary_genre}
Current Focus: ${contentInputs.focus}
Platform: ${contentInputs.platform}
Brand Tone: ${existingProfile?.tone_of_voice?.join(", ") || "authentic, engaging"}

Generate 10 creative content ideas suitable for ${contentInputs.platform === "all" ? "TikTok, Instagram Reels, and YouTube" : contentInputs.platform}.
Each idea should include a title and brief description.`,
        response_json_schema: {
          type: "object",
          properties: {
            ideas: {
              type: "array",
              items: {
                type: "object",
                properties: {
                  title: { type: "string" },
                  description: { type: "string" },
                  platform: { type: "string" }
                }
              }
            }
          }
        }
      });
      setGeneratedContent(response.ideas || []);
    } catch (error) {
      console.error("Error generating content ideas:", error);
      toast.error("Failed to generate content ideas");
    } finally {
      setIsGenerating(false);
    }
  };

  const generateCaptions = async () => {
    setIsGenerating(true);
    try {
      const response = await base44.integrations.Core.InvokeLLM({
        prompt: `Generate social media captions for a music artist:
        
Artist: ${selectedArtist?.stage_name}
Post Description: ${captionInputs.description}
Platform: ${captionInputs.platform}
Brand Tone: ${existingProfile?.tone_of_voice?.join(", ") || "authentic, engaging"}

Generate 3 unique caption options optimized for ${captionInputs.platform}.
Include relevant hashtags and emojis where appropriate.`,
        response_json_schema: {
          type: "object",
          properties: {
            captions: {
              type: "array",
              items: {
                type: "object",
                properties: {
                  caption: { type: "string" },
                  hashtags: { type: "string" }
                }
              }
            }
          }
        }
      });
      setGeneratedCaptions(response.captions || []);
    } catch (error) {
      console.error("Error generating captions:", error);
      toast.error("Failed to generate captions");
    } finally {
      setIsGenerating(false);
    }
  };

  const generateBios = async () => {
    setIsGenerating(true);
    try {
      const response = await base44.integrations.Core.InvokeLLM({
        prompt: `Generate press bios for a music artist:
        
Artist: ${selectedArtist?.stage_name}
Genre: ${selectedArtist?.primary_genre}
Story: ${bioInputs.story}
Accomplishments: ${bioInputs.accomplishments}
Vibe: ${bioInputs.vibe}

Generate:
1. A short bio (approximately 100 words)
2. A long bio (approximately 250-300 words)

Both should be written in third person, professional press release style.`,
        response_json_schema: {
          type: "object",
          properties: {
            short_bio: { type: "string" },
            long_bio: { type: "string" }
          }
        }
      });
      setGeneratedBios(response);
    } catch (error) {
      console.error("Error generating bios:", error);
      toast.error("Failed to generate bios");
    } finally {
      setIsGenerating(false);
    }
  };

  const generateLyricIdeas = async () => {
    setIsGenerating(true);
    try {
      const response = await base44.integrations.Core.InvokeLLM({
        prompt: `Generate lyric ideas for a song:
        
Artist Style: ${selectedArtist?.stage_name} (${selectedArtist?.primary_genre})
Theme: ${lyricInputs.theme}
Mood: ${lyricInputs.mood}
Reference Lines: ${lyricInputs.reference_lines}

Generate creative lyric ideas including:
1. Title options (5)
2. Hook/chorus concepts (3)
3. Verse ideas (4 lines each for 2 verses)
4. Bridge concept
Maintain the style and mood requested.`,
        response_json_schema: {
          type: "object",
          properties: {
            titles: { type: "array", items: { type: "string" } },
            hooks: { type: "array", items: { type: "string" } },
            verses: { type: "array", items: { type: "string" } },
            bridge: { type: "string" }
          }
        }
      });
      setGeneratedLyrics(response);
    } catch (error) {
      console.error("Error generating lyrics:", error);
      toast.error("Failed to generate lyric ideas");
    } finally {
      setIsGenerating(false);
    }
  };

  const saveBrandProfile = () => {
    if (!generatedBrand) return;
    saveBrandProfileMutation.mutate({
      brand_summary: generatedBrand.brand_summary,
      tone_of_voice: generatedBrand.tone_of_voice,
      visual_keywords: generatedBrand.visual_keywords,
      target_audience: generatedBrand.target_audience,
      color_palette: generatedBrand.color_palette,
      tagline_ideas: generatedBrand.tagline_ideas
    });
  };

  if (!isBandMember) {
    return (
      <div className="flex items-center justify-center min-h-96">
        <div className="text-center">
          <Sparkles className="h-16 w-16 text-zinc-700 mx-auto mb-4" />
          <h2 className="text-xl font-semibold text-white mb-2">Access Restricted</h2>
          <p className="text-zinc-500">You need to be assigned to an artist to access AI tools.</p>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold text-white tracking-tight">Brand Tools</h1>
          <p className="text-zinc-500 mt-1">AI-powered branding & creative tools</p>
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

      {/* Tabs */}
      <Tabs defaultValue={defaultTab} className="space-y-6">
        <TabsList className="bg-zinc-900 border border-zinc-800 p-1 flex-wrap h-auto gap-1">
          <TabsTrigger value="brand" className="data-[state=active]:bg-amber-500 data-[state=active]:text-black">
            <Palette className="h-4 w-4 mr-2" />
            Brand Profile
          </TabsTrigger>
          <TabsTrigger value="content" className="data-[state=active]:bg-amber-500 data-[state=active]:text-black">
            <Lightbulb className="h-4 w-4 mr-2" />
            Content Ideas
          </TabsTrigger>
          <TabsTrigger value="captions" className="data-[state=active]:bg-amber-500 data-[state=active]:text-black">
            <MessageCircle className="h-4 w-4 mr-2" />
            Captions
          </TabsTrigger>
          <TabsTrigger value="bios" className="data-[state=active]:bg-amber-500 data-[state=active]:text-black">
            <FileText className="h-4 w-4 mr-2" />
            Press Bios
          </TabsTrigger>
          <TabsTrigger value="creative" className="data-[state=active]:bg-amber-500 data-[state=active]:text-black">
            <Music className="h-4 w-4 mr-2" />
            Creative
          </TabsTrigger>
        </TabsList>

        {/* Brand Profile Tab */}
        <TabsContent value="brand" className="space-y-6">
          <div className="grid lg:grid-cols-2 gap-6">
            {/* Input Form */}
            <Card className="bg-zinc-900/50 border-zinc-800">
              <CardHeader>
                <CardTitle className="text-white flex items-center gap-2">
                  <Sparkles className="h-5 w-5 text-amber-500" />
                  Generate Brand Profile
                </CardTitle>
                <CardDescription className="text-zinc-500">
                  Create a comprehensive brand identity for {selectedArtist?.stage_name || "your artist"}
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="space-y-2">
                  <Label className="text-zinc-400">Genre / Sound</Label>
                  <Input
                    value={brandInputs.genre}
                    onChange={(e) => setBrandInputs({ ...brandInputs, genre: e.target.value })}
                    placeholder={selectedArtist?.primary_genre || "e.g., Alternative R&B, Indie Pop"}
                    className="bg-zinc-800 border-zinc-700 text-white"
                  />
                </div>
                <div className="space-y-2">
                  <Label className="text-zinc-400">Influences & Inspirations</Label>
                  <Input
                    value={brandInputs.influences}
                    onChange={(e) => setBrandInputs({ ...brandInputs, influences: e.target.value })}
                    placeholder="e.g., Frank Ocean, SZA, Tyler the Creator"
                    className="bg-zinc-800 border-zinc-700 text-white"
                  />
                </div>
                <div className="space-y-2">
                  <Label className="text-zinc-400">Artist Description / Vision</Label>
                  <Textarea
                    value={brandInputs.description}
                    onChange={(e) => setBrandInputs({ ...brandInputs, description: e.target.value })}
                    placeholder="Describe the artist's story, vision, and what makes them unique..."
                    className="bg-zinc-800 border-zinc-700 text-white min-h-24"
                  />
                </div>
                <Button
                  onClick={generateBrandProfile}
                  disabled={isGenerating}
                  className="w-full bg-gradient-to-r from-amber-500 to-amber-600 hover:from-amber-600 hover:to-amber-700 text-black font-semibold"
                >
                  {isGenerating ? (
                    <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                  ) : (
                    <Sparkles className="h-4 w-4 mr-2" />
                  )}
                  Generate Brand Profile
                </Button>
              </CardContent>
            </Card>

            {/* Results */}
            <Card className="bg-zinc-900/50 border-zinc-800">
              <CardHeader className="flex flex-row items-center justify-between">
                <CardTitle className="text-white">Generated Profile</CardTitle>
                {generatedBrand && (
                  <Button
                    onClick={saveBrandProfile}
                    disabled={saveBrandProfileMutation.isPending}
                    size="sm"
                    className="bg-amber-500 hover:bg-amber-600 text-black"
                  >
                    Save Profile
                  </Button>
                )}
              </CardHeader>
              <CardContent>
                {generatedBrand ? (
                  <div className="space-y-6">
                    <div>
                      <h4 className="text-sm font-medium text-zinc-400 mb-2">Brand Summary</h4>
                      <p className="text-zinc-300 text-sm leading-relaxed">{generatedBrand.brand_summary}</p>
                    </div>
                    <div>
                      <h4 className="text-sm font-medium text-zinc-400 mb-2">Tone of Voice</h4>
                      <div className="flex flex-wrap gap-2">
                        {generatedBrand.tone_of_voice?.map((tone, i) => (
                          <Badge key={i} className="bg-zinc-800 text-zinc-300">{tone}</Badge>
                        ))}
                      </div>
                    </div>
                    <div>
                      <h4 className="text-sm font-medium text-zinc-400 mb-2">Visual Keywords</h4>
                      <div className="flex flex-wrap gap-2">
                        {generatedBrand.visual_keywords?.map((keyword, i) => (
                          <Badge key={i} variant="outline" className="border-zinc-700 text-zinc-400">{keyword}</Badge>
                        ))}
                      </div>
                    </div>
                    <div>
                      <h4 className="text-sm font-medium text-zinc-400 mb-2">Target Audience</h4>
                      <p className="text-zinc-300 text-sm">{generatedBrand.target_audience}</p>
                    </div>
                    <div>
                      <h4 className="text-sm font-medium text-zinc-400 mb-2">Color Palette</h4>
                      <div className="flex gap-2">
                        {generatedBrand.color_palette?.map((color, i) => (
                          <div
                            key={i}
                            className="w-10 h-10 rounded-lg border border-zinc-700"
                            style={{ backgroundColor: color }}
                            title={color}
                          />
                        ))}
                      </div>
                    </div>
                    <div>
                      <h4 className="text-sm font-medium text-zinc-400 mb-2">Tagline Ideas</h4>
                      <ul className="space-y-1">
                        {generatedBrand.tagline_ideas?.map((tagline, i) => (
                          <li key={i} className="text-zinc-300 text-sm">• {tagline}</li>
                        ))}
                      </ul>
                    </div>
                  </div>
                ) : (
                  <div className="text-center py-12">
                    <Palette className="h-12 w-12 text-zinc-700 mx-auto mb-3" />
                    <p className="text-zinc-500">Generate a brand profile to see results</p>
                  </div>
                )}
              </CardContent>
            </Card>
          </div>

          {/* Existing Profile */}
          {existingProfile && (
            <Card className="bg-zinc-900/50 border-zinc-800">
              <CardHeader>
                <CardTitle className="text-white">Saved Brand Profile</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6">
                  {existingProfile.brand_summary && (
                    <div>
                      <h4 className="text-sm font-medium text-zinc-400 mb-2">Brand Summary</h4>
                      <p className="text-zinc-300 text-sm">{existingProfile.brand_summary}</p>
                    </div>
                  )}
                  {existingProfile.tone_of_voice?.length > 0 && (
                    <div>
                      <h4 className="text-sm font-medium text-zinc-400 mb-2">Tone of Voice</h4>
                      <div className="flex flex-wrap gap-2">
                        {existingProfile.tone_of_voice.map((tone, i) => (
                          <Badge key={i} className="bg-amber-500/20 text-amber-400">{tone}</Badge>
                        ))}
                      </div>
                    </div>
                  )}
                  {existingProfile.tagline_ideas?.length > 0 && (
                    <div>
                      <h4 className="text-sm font-medium text-zinc-400 mb-2">Taglines</h4>
                      <ul className="space-y-1">
                        {existingProfile.tagline_ideas.map((tagline, i) => (
                          <li key={i} className="text-zinc-300 text-sm">• {tagline}</li>
                        ))}
                      </ul>
                    </div>
                  )}
                </div>
              </CardContent>
            </Card>
          )}
        </TabsContent>

        {/* Content Ideas Tab */}
        <TabsContent value="content" className="space-y-6">
          <div className="grid lg:grid-cols-2 gap-6">
            <Card className="bg-zinc-900/50 border-zinc-800">
              <CardHeader>
                <CardTitle className="text-white flex items-center gap-2">
                  <Lightbulb className="h-5 w-5 text-amber-500" />
                  Content Ideas Generator
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="space-y-2">
                  <Label className="text-zinc-400">Current Focus</Label>
                  <Input
                    value={contentInputs.focus}
                    onChange={(e) => setContentInputs({ ...contentInputs, focus: e.target.value })}
                    placeholder="e.g., New single release, upcoming show, behind the scenes"
                    className="bg-zinc-800 border-zinc-700 text-white"
                  />
                </div>
                <div className="space-y-2">
                  <Label className="text-zinc-400">Platform</Label>
                  <Select
                    value={contentInputs.platform}
                    onValueChange={(value) => setContentInputs({ ...contentInputs, platform: value })}
                  >
                    <SelectTrigger className="bg-zinc-800 border-zinc-700 text-white">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent className="bg-zinc-800 border-zinc-700">
                      <SelectItem value="all" className="text-zinc-300">All Platforms</SelectItem>
                      <SelectItem value="tiktok" className="text-zinc-300">TikTok</SelectItem>
                      <SelectItem value="instagram" className="text-zinc-300">Instagram</SelectItem>
                      <SelectItem value="youtube" className="text-zinc-300">YouTube</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <Button
                  onClick={generateContentIdeas}
                  disabled={isGenerating || !contentInputs.focus}
                  className="w-full bg-gradient-to-r from-amber-500 to-amber-600 hover:from-amber-600 hover:to-amber-700 text-black font-semibold"
                >
                  {isGenerating ? (
                    <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                  ) : (
                    <Sparkles className="h-4 w-4 mr-2" />
                  )}
                  Generate Ideas
                </Button>
              </CardContent>
            </Card>

            <Card className="bg-zinc-900/50 border-zinc-800">
              <CardHeader>
                <CardTitle className="text-white">Generated Ideas</CardTitle>
              </CardHeader>
              <CardContent>
                {generatedContent.length > 0 ? (
                  <div className="space-y-3 max-h-96 overflow-y-auto">
                    {generatedContent.map((idea, i) => (
                      <div key={i} className="p-3 rounded-lg bg-zinc-800/50 border border-zinc-800">
                        <div className="flex items-start justify-between">
                          <h4 className="font-medium text-white text-sm">{idea.title}</h4>
                          <Badge className="bg-zinc-700 text-zinc-300 text-xs">{idea.platform}</Badge>
                        </div>
                        <p className="text-zinc-400 text-sm mt-1">{idea.description}</p>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="text-center py-12">
                    <Lightbulb className="h-12 w-12 text-zinc-700 mx-auto mb-3" />
                    <p className="text-zinc-500">Generate content ideas to see results</p>
                  </div>
                )}
              </CardContent>
            </Card>
          </div>
        </TabsContent>

        {/* Captions Tab */}
        <TabsContent value="captions" className="space-y-6">
          <div className="grid lg:grid-cols-2 gap-6">
            <Card className="bg-zinc-900/50 border-zinc-800">
              <CardHeader>
                <CardTitle className="text-white flex items-center gap-2">
                  <MessageCircle className="h-5 w-5 text-amber-500" />
                  Caption Generator
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="space-y-2">
                  <Label className="text-zinc-400">Post Description</Label>
                  <Textarea
                    value={captionInputs.description}
                    onChange={(e) => setCaptionInputs({ ...captionInputs, description: e.target.value })}
                    placeholder="Describe what the post is about..."
                    className="bg-zinc-800 border-zinc-700 text-white min-h-24"
                  />
                </div>
                <div className="space-y-2">
                  <Label className="text-zinc-400">Platform</Label>
                  <Select
                    value={captionInputs.platform}
                    onValueChange={(value) => setCaptionInputs({ ...captionInputs, platform: value })}
                  >
                    <SelectTrigger className="bg-zinc-800 border-zinc-700 text-white">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent className="bg-zinc-800 border-zinc-700">
                      <SelectItem value="instagram" className="text-zinc-300">Instagram</SelectItem>
                      <SelectItem value="tiktok" className="text-zinc-300">TikTok</SelectItem>
                      <SelectItem value="twitter" className="text-zinc-300">Twitter/X</SelectItem>
                      <SelectItem value="facebook" className="text-zinc-300">Facebook</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <Button
                  onClick={generateCaptions}
                  disabled={isGenerating || !captionInputs.description}
                  className="w-full bg-gradient-to-r from-amber-500 to-amber-600 hover:from-amber-600 hover:to-amber-700 text-black font-semibold"
                >
                  {isGenerating ? (
                    <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                  ) : (
                    <Sparkles className="h-4 w-4 mr-2" />
                  )}
                  Generate Captions
                </Button>
              </CardContent>
            </Card>

            <Card className="bg-zinc-900/50 border-zinc-800">
              <CardHeader>
                <CardTitle className="text-white">Generated Captions</CardTitle>
              </CardHeader>
              <CardContent>
                {generatedCaptions.length > 0 ? (
                  <div className="space-y-4">
                    {generatedCaptions.map((item, i) => (
                      <div key={i} className="p-4 rounded-lg bg-zinc-800/50 border border-zinc-800">
                        <div className="flex items-start justify-between gap-2">
                          <p className="text-zinc-300 text-sm whitespace-pre-wrap flex-1">{item.caption}</p>
                          <Button
                            variant="ghost"
                            size="icon"
                            onClick={() => copyToClipboard(item.caption + "\n\n" + item.hashtags, i)}
                            className="shrink-0 text-zinc-500 hover:text-white"
                          >
                            {copiedIndex === i ? (
                              <Check className="h-4 w-4 text-green-500" />
                            ) : (
                              <Copy className="h-4 w-4" />
                            )}
                          </Button>
                        </div>
                        <p className="text-amber-500 text-xs mt-2">{item.hashtags}</p>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="text-center py-12">
                    <MessageCircle className="h-12 w-12 text-zinc-700 mx-auto mb-3" />
                    <p className="text-zinc-500">Generate captions to see results</p>
                  </div>
                )}
              </CardContent>
            </Card>
          </div>
        </TabsContent>

        {/* Bios Tab */}
        <TabsContent value="bios" className="space-y-6">
          <div className="grid lg:grid-cols-2 gap-6">
            <Card className="bg-zinc-900/50 border-zinc-800">
              <CardHeader>
                <CardTitle className="text-white flex items-center gap-2">
                  <FileText className="h-5 w-5 text-amber-500" />
                  Press Bio Generator
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="space-y-2">
                  <Label className="text-zinc-400">Artist Story</Label>
                  <Textarea
                    value={bioInputs.story}
                    onChange={(e) => setBioInputs({ ...bioInputs, story: e.target.value })}
                    placeholder="Brief background story, how they started..."
                    className="bg-zinc-800 border-zinc-700 text-white"
                  />
                </div>
                <div className="space-y-2">
                  <Label className="text-zinc-400">Key Accomplishments</Label>
                  <Input
                    value={bioInputs.accomplishments}
                    onChange={(e) => setBioInputs({ ...bioInputs, accomplishments: e.target.value })}
                    placeholder="e.g., 1M streams, festival performances, collaborations"
                    className="bg-zinc-800 border-zinc-700 text-white"
                  />
                </div>
                <div className="space-y-2">
                  <Label className="text-zinc-400">Vibe / Feel</Label>
                  <Input
                    value={bioInputs.vibe}
                    onChange={(e) => setBioInputs({ ...bioInputs, vibe: e.target.value })}
                    placeholder="e.g., raw, authentic, boundary-pushing"
                    className="bg-zinc-800 border-zinc-700 text-white"
                  />
                </div>
                <Button
                  onClick={generateBios}
                  disabled={isGenerating}
                  className="w-full bg-gradient-to-r from-amber-500 to-amber-600 hover:from-amber-600 hover:to-amber-700 text-black font-semibold"
                >
                  {isGenerating ? (
                    <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                  ) : (
                    <Sparkles className="h-4 w-4 mr-2" />
                  )}
                  Generate Bios
                </Button>
              </CardContent>
            </Card>

            <Card className="bg-zinc-900/50 border-zinc-800">
              <CardHeader>
                <CardTitle className="text-white">Generated Bios</CardTitle>
              </CardHeader>
              <CardContent>
                {generatedBios ? (
                  <div className="space-y-6">
                    <div>
                      <div className="flex items-center justify-between mb-2">
                        <h4 className="text-sm font-medium text-zinc-400">Short Bio (~100 words)</h4>
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => copyToClipboard(generatedBios.short_bio, "short")}
                          className="text-zinc-500 hover:text-white"
                        >
                          {copiedIndex === "short" ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
                        </Button>
                      </div>
                      <p className="text-zinc-300 text-sm leading-relaxed">{generatedBios.short_bio}</p>
                    </div>
                    <div>
                      <div className="flex items-center justify-between mb-2">
                        <h4 className="text-sm font-medium text-zinc-400">Long Bio (~300 words)</h4>
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => copyToClipboard(generatedBios.long_bio, "long")}
                          className="text-zinc-500 hover:text-white"
                        >
                          {copiedIndex === "long" ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
                        </Button>
                      </div>
                      <p className="text-zinc-300 text-sm leading-relaxed">{generatedBios.long_bio}</p>
                    </div>
                  </div>
                ) : (
                  <div className="text-center py-12">
                    <FileText className="h-12 w-12 text-zinc-700 mx-auto mb-3" />
                    <p className="text-zinc-500">Generate bios to see results</p>
                  </div>
                )}
              </CardContent>
            </Card>
          </div>
        </TabsContent>

        {/* Creative Tab */}
        <TabsContent value="creative" className="space-y-6">
          <div className="grid lg:grid-cols-2 gap-6">
            <Card className="bg-zinc-900/50 border-zinc-800">
              <CardHeader>
                <CardTitle className="text-white flex items-center gap-2">
                  <Music className="h-5 w-5 text-amber-500" />
                  Lyric Idea Helper
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="space-y-2">
                  <Label className="text-zinc-400">Theme / Topic</Label>
                  <Input
                    value={lyricInputs.theme}
                    onChange={(e) => setLyricInputs({ ...lyricInputs, theme: e.target.value })}
                    placeholder="e.g., lost love, self-discovery, late night city"
                    className="bg-zinc-800 border-zinc-700 text-white"
                  />
                </div>
                <div className="space-y-2">
                  <Label className="text-zinc-400">Mood</Label>
                  <Input
                    value={lyricInputs.mood}
                    onChange={(e) => setLyricInputs({ ...lyricInputs, mood: e.target.value })}
                    placeholder="e.g., melancholic, triumphant, introspective"
                    className="bg-zinc-800 border-zinc-700 text-white"
                  />
                </div>
                <div className="space-y-2">
                  <Label className="text-zinc-400">Reference Lines (optional)</Label>
                  <Textarea
                    value={lyricInputs.reference_lines}
                    onChange={(e) => setLyricInputs({ ...lyricInputs, reference_lines: e.target.value })}
                    placeholder="Any lines or phrases you want to build on..."
                    className="bg-zinc-800 border-zinc-700 text-white"
                  />
                </div>
                <Button
                  onClick={generateLyricIdeas}
                  disabled={isGenerating || !lyricInputs.theme}
                  className="w-full bg-gradient-to-r from-amber-500 to-amber-600 hover:from-amber-600 hover:to-amber-700 text-black font-semibold"
                >
                  {isGenerating ? (
                    <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                  ) : (
                    <Sparkles className="h-4 w-4 mr-2" />
                  )}
                  Generate Ideas
                </Button>
              </CardContent>
            </Card>

            <Card className="bg-zinc-900/50 border-zinc-800">
              <CardHeader>
                <CardTitle className="text-white">Generated Ideas</CardTitle>
              </CardHeader>
              <CardContent>
                {generatedLyrics ? (
                  <div className="space-y-6 max-h-[500px] overflow-y-auto">
                    <div>
                      <h4 className="text-sm font-medium text-zinc-400 mb-2">Title Options</h4>
                      <div className="flex flex-wrap gap-2">
                        {generatedLyrics.titles?.map((title, i) => (
                          <Badge key={i} className="bg-amber-500/20 text-amber-400">{title}</Badge>
                        ))}
                      </div>
                    </div>
                    <div>
                      <h4 className="text-sm font-medium text-zinc-400 mb-2">Hook / Chorus Concepts</h4>
                      <div className="space-y-2">
                        {generatedLyrics.hooks?.map((hook, i) => (
                          <p key={i} className="text-zinc-300 text-sm italic">"{hook}"</p>
                        ))}
                      </div>
                    </div>
                    <div>
                      <h4 className="text-sm font-medium text-zinc-400 mb-2">Verse Ideas</h4>
                      <div className="space-y-3">
                        {generatedLyrics.verses?.map((verse, i) => (
                          <div key={i} className="p-3 rounded-lg bg-zinc-800/50">
                            <p className="text-xs text-zinc-500 mb-1">Verse {i + 1}</p>
                            <p className="text-zinc-300 text-sm whitespace-pre-wrap">{verse}</p>
                          </div>
                        ))}
                      </div>
                    </div>
                    {generatedLyrics.bridge && (
                      <div>
                        <h4 className="text-sm font-medium text-zinc-400 mb-2">Bridge Concept</h4>
                        <p className="text-zinc-300 text-sm italic">"{generatedLyrics.bridge}"</p>
                      </div>
                    )}
                  </div>
                ) : (
                  <div className="text-center py-12">
                    <Music className="h-12 w-12 text-zinc-700 mx-auto mb-3" />
                    <p className="text-zinc-500">Generate lyric ideas to see results</p>
                  </div>
                )}
              </CardContent>
            </Card>
          </div>
        </TabsContent>
      </Tabs>
    </div>
  );
}