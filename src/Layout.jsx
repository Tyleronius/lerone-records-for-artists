import React, { useState, useEffect } from "react";
import { Link } from "react-router-dom";
import { createPageUrl } from "./utils";
import { base44 } from "@/api/base44Client";
import { useQuery } from "@tanstack/react-query";
import {
  LayoutDashboard,
  Users,
  Music,
  Calendar,
  MessageSquare,
  FolderOpen,
  Sparkles,
  Settings,
  Menu,
  X,
  LogOut,
  ChevronDown,
  Bell,
  Megaphone
} from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { cn } from "@/lib/utils";
import { Toaster } from "@/components/ui/sonner";
import NotificationDropdown from "@/components/NotificationDropdown";
import PWASetup from "@/components/PWASetup";
import InstallPrompt from "@/components/InstallPrompt";

export default function Layout({ children, currentPageName }) {
  const [user, setUser] = useState(null);
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [artists, setArtists] = useState([]);
  const [selectedArtist, setSelectedArtist] = useState(null);

  const { data: bandMembers = [] } = useQuery({
    queryKey: ["bandMembers"],
    queryFn: () => base44.entities.BandMember.list(),
  });

  useEffect(() => {
    loadUser();
    loadArtists();
  }, []);

  const loadUser = async () => {
    try {
      const userData = await base44.auth.me();
      setUser(userData);
    } catch (e) {
      console.log("Not logged in");
    }
  };

  const loadArtists = async () => {
    try {
      const artistList = await base44.entities.Artist.list();
      setArtists(artistList);
      if (artistList.length > 0 && !selectedArtist) {
        setSelectedArtist(artistList[0]);
      }
    } catch (e) {
      console.log("Error loading artists");
    }
  };

  const isAdmin = user?.user_role === "LABEL_ADMIN" || !user?.user_role;
  const userArtistIds = isAdmin ? [] : bandMembers.filter(m => m.user_id === user?.id).map(m => m.artist_id);
  const isBandMember = isAdmin || userArtistIds.length > 0;

  const navigation = [
    { name: "Dashboard", icon: LayoutDashboard, page: "Dashboard" },
    { name: "Artists", icon: Music, page: "Artists", adminOnly: true },
    { name: "Projects", icon: FolderOpen, page: "Projects", requiresBandMember: true },
    { name: "Calendar", icon: Calendar, page: "Calendar", requiresBandMember: true },
    { name: "Messages", icon: MessageSquare, page: "Messages", requiresBandMember: true },
    { name: "Marketing", icon: Megaphone, page: "Marketing", requiresBandMember: true },
    { name: "Brand Tools", icon: Sparkles, page: "BrandTools", requiresBandMember: true },
    { name: "AI Feedback", icon: Sparkles, page: "AIFeedback", requiresBandMember: true },
    { name: "Team", icon: Users, page: "Team", adminOnly: true },
    { name: "Settings", icon: Settings, page: "Settings" },
  ];

  const filteredNav = navigation.filter(item => {
    if (item.adminOnly && !isAdmin) return false;
    if (item.requiresBandMember && !isBandMember) return false;
    return true;
  });

  const handleLogout = async () => {
    await base44.auth.logout();
  };

  return (
    <div className="min-h-screen bg-zinc-950">
      <PWASetup />
      <InstallPrompt />
      <style>{`
        :root {
          --lerone-rose-gold: #D4AF37;
          --lerone-champagne: #F7E7CE;
          --lerone-platinum: #E5E4E2;
          --lerone-midnight: #0F0F0F;
          --lerone-slate: #1C1C1E;
          --lerone-accent: #C9A66C;
        }
      `}</style>

      {/* Mobile Header */}
      <div className="lg:hidden fixed top-0 left-0 right-0 z-50 bg-zinc-950/95 backdrop-blur-xl border-b border-zinc-800">
        <div className="flex items-center justify-between px-4 py-3">
          <div className="flex items-center gap-3">
            <Button
              variant="ghost"
              size="icon"
              onClick={() => setSidebarOpen(!sidebarOpen)}
              className="text-zinc-400 hover:text-white"
            >
              {sidebarOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
            </Button>
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-xl bg-zinc-800 flex items-center justify-center border border-zinc-700">
                <span className="text-[#E5C5A0] font-light text-base tracking-wider" style={{fontFamily: 'serif'}}>LR</span>
              </div>
              <span className="font-light text-[#E5C5A0] tracking-[0.15em] text-lg" style={{fontFamily: 'serif'}}>LERONE RECORDS</span>
            </div>
          </div>
          <div className="flex items-center gap-2">
            {user && <NotificationDropdown user={user} />}
            {user && (
              <Avatar className="h-8 w-8 border border-zinc-700">
                <AvatarImage src={user.profile_image} />
                <AvatarFallback className="bg-zinc-800 text-[#D4AF37] text-xs">
                  {user.full_name?.charAt(0)?.toUpperCase() || user.email?.charAt(0)?.toUpperCase()}
                </AvatarFallback>
              </Avatar>
            )}
          </div>
        </div>
      </div>

      {/* Sidebar */}
      <aside
        className={cn(
          "fixed inset-y-0 left-0 z-40 w-72 bg-zinc-950 border-r border-zinc-800 transform transition-transform duration-300 lg:translate-x-0",
          sidebarOpen ? "translate-x-0" : "-translate-x-full"
        )}
      >
        <div className="flex flex-col h-full">
          {/* Logo */}
          <div className="p-8 border-b border-zinc-800/50">
            <div className="flex items-center gap-4">
              <div className="relative w-12 h-12">
                <div className="absolute inset-0 rounded-2xl bg-amber-400/30 blur-lg"></div>
                <div className="relative w-12 h-12 rounded-2xl bg-zinc-800 flex items-center justify-center border border-zinc-700">
                  <span className="text-[#E5C5A0] font-light text-xl tracking-wider" style={{fontFamily: 'serif'}}>LR</span>
                </div>
              </div>
              <div>
                <h1 className="font-light text-[#E5C5A0] tracking-[0.2em] text-xl" style={{fontFamily: 'serif'}}>LERONE RECORDS</h1>
              </div>
            </div>
          </div>

          {/* Artist Selector (for non-admins or quick access) */}
          {artists.length > 0 && (
            <div className="px-4 py-4 border-b border-zinc-800">
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button
                    variant="ghost"
                    className="w-full justify-between bg-zinc-900 hover:bg-zinc-800 text-white border border-zinc-800"
                  >
                    <span className="truncate">{selectedArtist?.stage_name || "Select Artist"}</span>
                    <ChevronDown className="h-4 w-4 text-zinc-500" />
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent className="w-64 bg-zinc-900 border-zinc-800">
                  {artists.map((artist) => (
                    <DropdownMenuItem
                      key={artist.id}
                      onClick={() => setSelectedArtist(artist)}
                      className="text-zinc-300 hover:text-white hover:bg-zinc-800 cursor-pointer"
                    >
                      {artist.stage_name}
                    </DropdownMenuItem>
                  ))}
                </DropdownMenuContent>
              </DropdownMenu>
            </div>
          )}

          {/* Navigation */}
          <nav className="flex-1 px-3 py-4 space-y-1 overflow-y-auto">
            {filteredNav.map((item) => {
              const isActive = currentPageName === item.page;
              return (
                <Link
                  key={item.name}
                  to={createPageUrl(item.page)}
                  onClick={() => setSidebarOpen(false)}
                  className={cn(
                    "flex items-center gap-3 px-4 py-3 rounded-xl text-sm font-medium transition-all duration-200",
                    isActive
                      ? "bg-gradient-to-r from-[#D4AF37]/20 to-[#C9A66C]/10 text-[#D4AF37] border border-[#D4AF37]/20"
                      : "text-zinc-400 hover:text-white hover:bg-zinc-900"
                  )}
                >
                  <item.icon className={cn("h-5 w-5", isActive && "text-amber-500")} />
                  {item.name}
                </Link>
              );
            })}
          </nav>

          {/* User Profile */}
          {user && (
            <div className="p-4 border-t border-zinc-800">
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button
                    variant="ghost"
                    className="w-full justify-start gap-3 px-3 py-6 hover:bg-zinc-900"
                  >
                    <Avatar className="h-9 w-9 border border-zinc-700">
                      <AvatarImage src={user.profile_image} />
                      <AvatarFallback className="bg-zinc-800 text-[#D4AF37]">
                        {user.full_name?.charAt(0)?.toUpperCase() || user.email?.charAt(0)?.toUpperCase()}
                      </AvatarFallback>
                    </Avatar>
                    <div className="flex-1 text-left">
                      <p className="text-sm font-medium text-white truncate capitalize">
                        {user.full_name || "User"}
                      </p>
                      <p className="text-xs text-zinc-500 truncate">{user.email}</p>
                    </div>
                    <ChevronDown className="h-4 w-4 text-zinc-500" />
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent className="w-64 bg-zinc-900 border-zinc-800" align="end">
                  <DropdownMenuItem className="text-zinc-300 hover:text-white hover:bg-zinc-800">
                    <Link to={createPageUrl("Settings")} className="flex items-center gap-2 w-full">
                      <Settings className="h-4 w-4" />
                      Settings
                    </Link>
                  </DropdownMenuItem>
                  <DropdownMenuSeparator className="bg-zinc-800" />
                  <DropdownMenuItem
                    onClick={handleLogout}
                    className="text-red-400 hover:text-red-300 hover:bg-zinc-800 cursor-pointer"
                  >
                    <LogOut className="h-4 w-4 mr-2" />
                    Sign out
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            </div>
          )}
        </div>
      </aside>

      {/* Mobile Overlay */}
      {sidebarOpen && (
        <div
          className="fixed inset-0 z-30 bg-black/60 lg:hidden"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      {/* Main Content */}
      <main className="lg:pl-72 pt-16 lg:pt-0 min-h-screen">
        <div className="p-4 lg:p-8">
          {children}
        </div>
      </main>
      <Toaster richColors position="top-right" />
    </div>
  );
}