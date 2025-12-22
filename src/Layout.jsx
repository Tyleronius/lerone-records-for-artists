import React, { useState } from "react";
import { Link } from "react-router-dom";
import { createPageUrl } from "./utils";
import { base44 } from "@/api/base44Client";
import { AppContextProvider, useAppContext } from "@/components/contexts/AppContext";
import { PermissionsProvider, usePermissions } from "@/components/contexts/PermissionsContext";
import BandSwitcher from "@/components/BandSwitcher";
import PermissionGate from "@/components/PermissionGate";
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
  Megaphone,
  TrendingUp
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
import AIAssistant from "@/components/AIAssistant";

function LayoutContent({ children, currentPageName }) {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const { user, selectedArtist, setSelectedArtist, artists } = useAppContext();
  const { isAdmin = false, canManageOrg = false, canCreateBands = false, isOwner = false, canAccessBilling = false, loading: permissionsLoading } = usePermissions() || {};

  const navigation = [
    { name: "Dashboard", icon: LayoutDashboard, page: "Dashboard" },
    { name: "Artists", icon: Music, page: "Artists", requirePermission: "admin" },
    { name: "Projects", icon: FolderOpen, page: "Projects" },
    { name: "Calendar", icon: Calendar, page: "Calendar" },
    { name: "Chat", icon: MessageSquare, page: "Messages" },
    { name: "Marketing", icon: Megaphone, page: "Marketing" },
    { name: "Streaming Analytics", icon: TrendingUp, page: "StreamingAnalytics" },
    { name: "AI Tools", icon: Sparkles, page: "AITools" },
    { name: "Team", icon: Users, page: "Team", requirePermission: "manageOrg" },
    { name: "Settings", icon: Settings, page: "Settings" },
  ];

  const filteredNav = navigation.filter(item => {
    if (item.requirePermission === "admin" && !isAdmin) return false;
    if (item.requirePermission === "manageOrg" && !canManageOrg) return false;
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

        /* Light mode overrides */
        .light-mode {
          --bg-primary: #ffffff;
          --bg-secondary: #f8f9fa;
          --bg-tertiary: #e9ecef;
          --text-primary: #1a1a1a;
          --text-secondary: #6c757d;
          --border-color: #dee2e6;
        }

        /* Backgrounds */
        .light-mode .bg-zinc-950 { background-color: #ffffff !important; }
        .light-mode .bg-zinc-900 { background-color: #f8f9fa !important; }
        .light-mode .bg-zinc-900\\/50 { background-color: rgba(248, 249, 250, 0.8) !important; }
        .light-mode .bg-zinc-900\\/95 { background-color: rgba(248, 249, 250, 0.95) !important; }
        .light-mode .bg-zinc-800 { background-color: #e9ecef !important; }
        .light-mode .bg-zinc-800\\/50 { background-color: rgba(233, 236, 239, 0.5) !important; }
        .light-mode .bg-zinc-800\\/60 { background-color: rgba(233, 236, 239, 0.6) !important; }
        .light-mode .bg-zinc-700 { background-color: #dee2e6 !important; }

        /* Text colors */
        .light-mode .text-white { color: #1a1a1a !important; }
        .light-mode .text-zinc-100 { color: #212529 !important; }
        .light-mode .text-zinc-200 { color: #343a40 !important; }
        .light-mode .text-zinc-300 { color: #495057 !important; }
        .light-mode .text-zinc-400 { color: #6c757d !important; }
        .light-mode .text-zinc-500 { color: #6c757d !important; }
        .light-mode .text-zinc-600 { color: #868e96 !important; }
        .light-mode .text-zinc-700 { color: #adb5bd !important; }

        /* Borders */
        .light-mode .border-zinc-800 { border-color: #dee2e6 !important; }
        .light-mode .border-zinc-700 { border-color: #ced4da !important; }
        .light-mode .border-zinc-800\\/50 { border-color: rgba(222, 226, 230, 0.5) !important; }

        /* Hover states */
        .light-mode .hover\\:bg-zinc-900:hover { background-color: #e9ecef !important; }
        .light-mode .hover\\:bg-zinc-800:hover { background-color: #dee2e6 !important; }
        .light-mode .hover\\:text-white:hover { color: #1a1a1a !important; }

        /* Specific components */
        .light-mode [class*="bg-zinc-800"] { background-color: #e9ecef !important; }
        .light-mode [class*="border-zinc"] { border-color: #dee2e6 !important; }

        /* Cards and dialogs */
        .light-mode .backdrop-blur-xl { background-color: rgba(255, 255, 255, 0.95) !important; }

        /* Input fields */
        .light-mode input, .light-mode textarea, .light-mode select {
          background-color: #ffffff !important;
          border-color: #ced4da !important;
          color: #1a1a1a !important;
        }

        .light-mode input::placeholder, .light-mode textarea::placeholder {
          color: #6c757d !important;
        }

        /* Buttons and interactive elements */
        .light-mode button[class*="bg-zinc"] {
          background-color: #e9ecef !important;
        }

        .light-mode button[class*="text-zinc"] {
          color: #6c757d !important;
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

          {/* Band Switcher */}
          <BandSwitcher />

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
      <AIAssistant currentPage={currentPageName} user={user} />
      <Toaster richColors position="top-right" />
    </div>
  );
}

function LayoutWrapper({ children, currentPageName }) {
  const { user } = useAppContext();
  
  return (
    <PermissionsProvider user={user}>
      <LayoutContent children={children} currentPageName={currentPageName} />
    </PermissionsProvider>
  );
}

const Layout = ({ children, currentPageName }) => {
  return (
    <AppContextProvider>
      <LayoutWrapper children={children} currentPageName={currentPageName} />
    </AppContextProvider>
  );
};

export default Layout;