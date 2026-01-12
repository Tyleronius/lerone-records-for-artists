import React, { useState } from "react";
import { base44 } from "@/api/base44Client";
import { useQuery } from "@tanstack/react-query";
import { useAppContext } from "@/components/contexts/AppContext";
import {
  FileText,
  Download,
  Image as ImageIcon,
  Music2,
  User,
  Loader2,
  Sparkles,
  ExternalLink
} from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";
import { toast } from "sonner";
import jsPDF from "jspdf";

export default function PressKitGenerator({ artistId }) {
  const [isGenerating, setIsGenerating] = useState(false);
  const [selectedAssets, setSelectedAssets] = useState({
    biography: true,
    pressPhotos: true,
    logo: true,
    socialLinks: true,
    recentReleases: true,
    streamingStats: true
  });

  const { data: artist } = useQuery({
    queryKey: ["artist", artistId],
    queryFn: () => base44.entities.Artist.filter({ id: artistId }),
    select: (data) => data[0],
    enabled: !!artistId,
  });

  const { data: brandProfile } = useQuery({
    queryKey: ["brandProfile", artistId],
    queryFn: () => base44.entities.BrandProfile.filter({ artist_id: artistId }),
    select: (data) => data[0],
    enabled: !!artistId,
  });

  const { data: projects = [] } = useQuery({
    queryKey: ["artistProjects", artistId],
    queryFn: () => base44.entities.Project.filter({ artist_id: artistId }),
    enabled: !!artistId,
  });

  const { data: analytics = [] } = useQuery({
    queryKey: ["analytics", artistId],
    queryFn: () => base44.entities.StreamingAnalytics.filter({ artist_id: artistId }),
    enabled: !!artistId,
  });

  const releasedProjects = projects.filter(p => p.status === "RELEASED");
  const totalStreams = analytics.reduce((sum, a) => sum + (a.streams || 0), 0);

  const generatePDF = async () => {
    if (!artist) return;
    
    setIsGenerating(true);
    try {
      const doc = new jsPDF();
      let yPosition = 20;

      // Header
      doc.setFontSize(24);
      doc.text(artist.stage_name || "Artist", 20, yPosition);
      yPosition += 10;

      doc.setFontSize(12);
      doc.setTextColor(100);
      if (artist.primary_genre) {
        doc.text(artist.primary_genre, 20, yPosition);
        yPosition += 10;
      }

      yPosition += 10;

      // Biography
      if (selectedAssets.biography && (artist.bio || brandProfile?.short_bio)) {
        doc.setFontSize(16);
        doc.setTextColor(0);
        doc.text("Biography", 20, yPosition);
        yPosition += 8;

        doc.setFontSize(10);
        doc.setTextColor(60);
        const bioText = brandProfile?.short_bio || artist.bio || "";
        const bioLines = doc.splitTextToSize(bioText, 170);
        doc.text(bioLines, 20, yPosition);
        yPosition += bioLines.length * 5 + 10;
      }

      // Recent Releases
      if (selectedAssets.recentReleases && releasedProjects.length > 0) {
        doc.setFontSize(16);
        doc.setTextColor(0);
        doc.text("Recent Releases", 20, yPosition);
        yPosition += 8;

        doc.setFontSize(10);
        doc.setTextColor(60);
        releasedProjects.slice(0, 5).forEach(project => {
          doc.text(`• ${project.name} (${project.type})`, 25, yPosition);
          yPosition += 6;
        });
        yPosition += 5;
      }

      // Streaming Stats
      if (selectedAssets.streamingStats && totalStreams > 0) {
        doc.setFontSize(16);
        doc.setTextColor(0);
        doc.text("Streaming Performance", 20, yPosition);
        yPosition += 8;

        doc.setFontSize(10);
        doc.setTextColor(60);
        doc.text(`Total Streams: ${totalStreams.toLocaleString()}`, 25, yPosition);
        yPosition += 6;
        doc.text(`Releases: ${releasedProjects.length}`, 25, yPosition);
        yPosition += 10;
      }

      // Social Links
      if (selectedAssets.socialLinks && artist.social_links) {
        doc.setFontSize(16);
        doc.setTextColor(0);
        doc.text("Social Media & Streaming", 20, yPosition);
        yPosition += 8;

        doc.setFontSize(10);
        doc.setTextColor(60);
        Object.entries(artist.social_links).forEach(([platform, url]) => {
          if (url) {
            doc.text(`${platform.charAt(0).toUpperCase() + platform.slice(1)}: ${url}`, 25, yPosition);
            yPosition += 6;
          }
        });
      }

      // Footer
      yPosition = 280;
      doc.setFontSize(8);
      doc.setTextColor(150);
      doc.text(`Generated on ${new Date().toLocaleDateString()}`, 20, yPosition);

      // Save
      doc.save(`${artist.stage_name}_Press_Kit.pdf`);
      toast.success("Press kit generated!");
    } catch (error) {
      toast.error("Failed to generate press kit");
      console.error(error);
    } finally {
      setIsGenerating(false);
    }
  };

  const downloadAsset = (url, filename) => {
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    link.target = '_blank';
    link.click();
  };

  if (!artist) {
    return (
      <div className="flex items-center justify-center py-16">
        <Loader2 className="h-8 w-8 animate-spin text-amber-500" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-lg font-semibold text-white">Press Kit Generator</h2>
          <p className="text-sm text-zinc-500 mt-1">Download media assets and generate press materials</p>
        </div>
        <Button
          onClick={generatePDF}
          disabled={isGenerating}
          className="bg-amber-500 hover:bg-amber-600 text-black"
        >
          {isGenerating ? (
            <>
              <Loader2 className="h-4 w-4 mr-2 animate-spin" />
              Generating...
            </>
          ) : (
            <>
              <Download className="h-4 w-4 mr-2" />
              Generate PDF
            </>
          )}
        </Button>
      </div>

      <div className="grid lg:grid-cols-3 gap-6">
        {/* Configuration */}
        <Card className="bg-zinc-900/50 border-zinc-800">
          <CardHeader>
            <CardTitle className="text-white text-base">Include in Press Kit</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            <div className="flex items-center space-x-2">
              <Checkbox
                id="biography"
                checked={selectedAssets.biography}
                onCheckedChange={(checked) => setSelectedAssets({ ...selectedAssets, biography: checked })}
                className="border-zinc-600 data-[state=checked]:bg-amber-500 data-[state=checked]:border-amber-500"
              />
              <Label htmlFor="biography" className="text-zinc-300 text-sm cursor-pointer">
                Artist Biography
              </Label>
            </div>
            <div className="flex items-center space-x-2">
              <Checkbox
                id="pressPhotos"
                checked={selectedAssets.pressPhotos}
                onCheckedChange={(checked) => setSelectedAssets({ ...selectedAssets, pressPhotos: checked })}
                className="border-zinc-600 data-[state=checked]:bg-amber-500 data-[state=checked]:border-amber-500"
              />
              <Label htmlFor="pressPhotos" className="text-zinc-300 text-sm cursor-pointer">
                Press Photos
              </Label>
            </div>
            <div className="flex items-center space-x-2">
              <Checkbox
                id="logo"
                checked={selectedAssets.logo}
                onCheckedChange={(checked) => setSelectedAssets({ ...selectedAssets, logo: checked })}
                className="border-zinc-600 data-[state=checked]:bg-amber-500 data-[state=checked]:border-amber-500"
              />
              <Label htmlFor="logo" className="text-zinc-300 text-sm cursor-pointer">
                Artist Logo
              </Label>
            </div>
            <div className="flex items-center space-x-2">
              <Checkbox
                id="socialLinks"
                checked={selectedAssets.socialLinks}
                onCheckedChange={(checked) => setSelectedAssets({ ...selectedAssets, socialLinks: checked })}
                className="border-zinc-600 data-[state=checked]:bg-amber-500 data-[state=checked]:border-amber-500"
              />
              <Label htmlFor="socialLinks" className="text-zinc-300 text-sm cursor-pointer">
                Social Media Links
              </Label>
            </div>
            <div className="flex items-center space-x-2">
              <Checkbox
                id="recentReleases"
                checked={selectedAssets.recentReleases}
                onCheckedChange={(checked) => setSelectedAssets({ ...selectedAssets, recentReleases: checked })}
                className="border-zinc-600 data-[state=checked]:bg-amber-500 data-[state=checked]:border-amber-500"
              />
              <Label htmlFor="recentReleases" className="text-zinc-300 text-sm cursor-pointer">
                Recent Releases
              </Label>
            </div>
            <div className="flex items-center space-x-2">
              <Checkbox
                id="streamingStats"
                checked={selectedAssets.streamingStats}
                onCheckedChange={(checked) => setSelectedAssets({ ...selectedAssets, streamingStats: checked })}
                className="border-zinc-600 data-[state=checked]:bg-amber-500 data-[state=checked]:border-amber-500"
              />
              <Label htmlFor="streamingStats" className="text-zinc-300 text-sm cursor-pointer">
                Streaming Statistics
              </Label>
            </div>
          </CardContent>
        </Card>

        {/* Assets Preview */}
        <div className="lg:col-span-2 space-y-4">
          {/* Logo */}
          {artist.logo_image && (
            <Card className="bg-zinc-900/50 border-zinc-800">
              <CardHeader className="flex flex-row items-center justify-between pb-3">
                <div className="flex items-center gap-2">
                  <ImageIcon className="h-5 w-5 text-amber-500" />
                  <CardTitle className="text-white text-base">Artist Logo</CardTitle>
                </div>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => downloadAsset(artist.logo_image, `${artist.stage_name}_Logo.png`)}
                  className="border-zinc-700 text-zinc-400 hover:text-white"
                >
                  <Download className="h-3 w-3 mr-2" />
                  Download
                </Button>
              </CardHeader>
              <CardContent>
                <img
                  src={artist.logo_image}
                  alt="Logo"
                  className="h-24 w-auto object-contain bg-zinc-800 rounded-lg p-4 border border-zinc-700"
                />
              </CardContent>
            </Card>
          )}

          {/* Press Photos */}
          {artist.press_photos?.length > 0 && (
            <Card className="bg-zinc-900/50 border-zinc-800">
              <CardHeader>
                <div className="flex items-center gap-2">
                  <ImageIcon className="h-5 w-5 text-amber-500" />
                  <CardTitle className="text-white text-base">Press Photos ({artist.press_photos.length})</CardTitle>
                </div>
              </CardHeader>
              <CardContent>
                <div className="grid grid-cols-3 gap-3">
                  {artist.press_photos.slice(0, 6).map((photo, index) => (
                    <div key={index} className="relative group">
                      <img
                        src={photo.url}
                        alt={photo.title}
                        className="w-full aspect-square object-cover rounded-lg border border-zinc-700"
                      />
                      <Button
                        size="icon"
                        variant="secondary"
                        className="absolute top-2 right-2 h-7 w-7 opacity-0 group-hover:opacity-100 bg-zinc-900/90"
                        onClick={() => downloadAsset(photo.url, `${artist.stage_name}_${photo.title}.jpg`)}
                      >
                        <Download className="h-3 w-3" />
                      </Button>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>
          )}

          {/* Quick Stats */}
          <div className="grid sm:grid-cols-2 gap-4">
            <Card className="bg-zinc-900/50 border-zinc-800">
              <CardContent className="p-4">
                <div className="flex items-center gap-3">
                  <div className="p-2 rounded-lg bg-emerald-500/10">
                    <Music2 className="h-5 w-5 text-emerald-500" />
                  </div>
                  <div>
                    <p className="text-2xl font-bold text-white">{releasedProjects.length}</p>
                    <p className="text-xs text-zinc-500">Releases</p>
                  </div>
                </div>
              </CardContent>
            </Card>
            <Card className="bg-zinc-900/50 border-zinc-800">
              <CardContent className="p-4">
                <div className="flex items-center gap-3">
                  <div className="p-2 rounded-lg bg-purple-500/10">
                    <Music2 className="h-5 w-5 text-purple-500" />
                  </div>
                  <div>
                    <p className="text-2xl font-bold text-white">{totalStreams.toLocaleString()}</p>
                    <p className="text-xs text-zinc-500">Total Streams</p>
                  </div>
                </div>
              </CardContent>
            </Card>
          </div>
        </div>
      </div>
    </div>
  );
}