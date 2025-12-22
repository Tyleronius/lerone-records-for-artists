import React from "react";
import { usePermissions } from "@/components/contexts/PermissionsContext";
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
  const { selectedArtist, setSelectedArtist } = useAppContext();
  const { isAdmin, getAccessibleBandIds, bandMemberships } = usePermissions();

  const { data: allArtists = [] } = useQuery({
    queryKey: ["artists"],
    queryFn: () => base44.entities.Artist.list(),
  });

  // Filter artists based on permissions
  const accessibleArtists = React.useMemo(() => {
    const bandIds = getAccessibleBandIds();
    if (bandIds === "all") return allArtists;
    if (!Array.isArray(bandIds)) return [];
    return allArtists.filter(artist => bandIds.includes(artist.id));
  }, [allArtists, getAccessibleBandIds]);

  if (accessibleArtists.length === 0) return null;

  return (
    <div className="px-4 py-3 border-b border-zinc-800">
      <Select
        value={selectedArtist?.id || ""}
        onValueChange={(value) => {
          const artist = accessibleArtists.find(a => a.id === value);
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
          {accessibleArtists.map((artist) => {
            const membership = bandMemberships.find(m => m.band_id === artist.id);
            const role = isAdmin ? "Admin" : membership?.band_role || "Member";
            
            return (
              <SelectItem key={artist.id} value={artist.id} className="text-zinc-300">
                <div className="flex items-center justify-between w-full">
                  <span>{artist.stage_name}</span>
                  <span className="text-xs text-zinc-500 ml-2">({role})</span>
                </div>
              </SelectItem>
            );
          })}
        </SelectContent>
      </Select>
    </div>
  );
}