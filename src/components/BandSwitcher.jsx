import React from "react";
import { useAppContext } from "@/components/contexts/AppContext";
import { base44 } from "@/api/base44Client";
import { useQuery } from "@tanstack/react-query";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Music } from "lucide-react";

export default function BandSwitcher() {
  const { selectedArtist, setSelectedArtist, artists } = useAppContext();

  if (artists.length === 0) return null;

  return (
    <div className="px-4 py-3 border-b border-zinc-800">
      <Select
        value={selectedArtist?.id || ""}
        onValueChange={(value) => {
          const artist = artists.find(a => a.id === value);
          setSelectedArtist(artist);
        }}
      >
        <SelectTrigger className="bg-zinc-800 border-zinc-700 text-white">
          <div className="flex items-center gap-2">
            <Music className="h-4 w-4" />
            <SelectValue placeholder="Select a band" />
          </div>
        </SelectTrigger>
        <SelectContent className="bg-zinc-900 border-zinc-800">
          {artists.map((artist) => (
            <SelectItem key={artist.id} value={artist.id} className="text-zinc-300">
              <span>{artist.stage_name}</span>
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  );
}