import React, { useState, useEffect } from "react";
import { base44 } from "@/api/base44Client";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import {
  User,
  Bell,
  Palette,
  Shield,
  Save,
  Plus,
  Edit,
  Trash2,
  ListChecks,
  Loader2,
  Upload,
  Camera,
  LogOut
} from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Switch } from "@/components/ui/switch";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { toast } from "sonner";
import { cn } from "@/lib/utils";

const DEFAULT_TEMPLATES = [
  {
    name: "Song Release Checklist",
    scope: "PROJECT_TYPE",
    project_type_filter: "SONG",
    items: [
      { label: "Finalize mix" },
      { label: "Master track" },
      { label: "Create cover artwork" },
      { label: "Register work with BMI/ASCAP" },
      { label: "Write press release" },
      { label: "Submit to distributors" },
      { label: "Schedule social media posts" },
      { label: "Create content for TikTok/Reels" },
      { label: "Pitch to playlists" },
      { label: "Send to blogs/press" },
      { label: "Release day promotion" }
    ]
  },
  {
    name: "Show Prep Checklist",
    scope: "PROJECT_TYPE",
    project_type_filter: "SHOW",
    items: [
      { label: "Confirm venue details" },
      { label: "Create setlist" },
      { label: "Schedule rehearsals" },
      { label: "Confirm sound check time" },
      { label: "Arrange transportation" },
      { label: "Prepare merchandise" },
      { label: "Promote event on socials" },
      { label: "Send guest list" },
      { label: "Pack equipment" },
      { label: "Day-of soundcheck" }
    ]
  },
  {
    name: "Studio Session Checklist",
    scope: "GENERIC",
    items: [
      { label: "Book studio time" },
      { label: "Prepare demo/reference tracks" },
      { label: "Bring lyrics/notes" },
      { label: "Test equipment" },
      { label: "Backup session files" },
      { label: "Review takes" },
      { label: "Export stems" }
    ]
  },
  {
    name: "Content Day Checklist",
    scope: "GENERIC",
    items: [
      { label: "Plan content ideas" },
      { label: "Prepare outfits/looks" },
      { label: "Book location/studio" },
      { label: "Charge all devices" },
      { label: "Shoot photos" },
      { label: "Shoot video content" },
      { label: "Review and select best takes" },
      { label: "Edit and export" },
      { label: "Schedule posts" }
    ]
  }
];

export default function Settings() {
  const [user, setUser] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isUploadingImage, setIsUploadingImage] = useState(false);
  const [profileData, setProfileData] = useState({
    full_name: "",
    phone: "",
    user_role: "BAND_MEMBER",
    profile_image: ""
  });
  const [preferences, setPreferences] = useState({
    theme: "dark",
    notifications_enabled: true,
    email_notifications: true
  });
  const [userSettings, setUserSettings] = useState({
    default_event_reminder_minutes: 60,
    in_app_notifications_enabled: true,
    email_notifications_enabled: true,
    notification_preferences: {
      invitations: { in_app: true, email: true },
      task_assignments: { in_app: true, email: true },
      project_updates: { in_app: true, email: false },
      file_comments: { in_app: true, email: true },
      mentions: { in_app: true, email: true },
      chat_messages: { in_app: true, email: false },
      video_calls: { in_app: true, email: false }
    },
    scheduling_preferences: {
      available_days: [],
      preferred_time_start: "09:00",
      preferred_time_end: "18:00",
      activity_types: [],
      avoid_days: []
    }
  });
  const [isTemplateDialogOpen, setIsTemplateDialogOpen] = useState(false);
  const [editingTemplate, setEditingTemplate] = useState(null);
  const [templateFormData, setTemplateFormData] = useState({
    name: "",
    description: "",
    scope: "GENERIC",
    project_type_filter: "",
    items: []
  });
  const [newItemLabel, setNewItemLabel] = useState("");

  const queryClient = useQueryClient();

  const { data: userSettingsData = [] } = useQuery({
    queryKey: ["userSettings", user?.id],
    queryFn: () => base44.entities.UserSettings.filter({ user_id: user?.id }),
    enabled: !!user?.id,
  });

  useEffect(() => {
    loadUser();
  }, []);

  useEffect(() => {
    if (userSettingsData.length > 0) {
      setUserSettings({
        default_event_reminder_minutes: userSettingsData[0].default_event_reminder_minutes || 60,
        in_app_notifications_enabled: userSettingsData[0].in_app_notifications_enabled !== false,
        email_notifications_enabled: userSettingsData[0].email_notifications_enabled !== false,
        notification_preferences: userSettingsData[0].notification_preferences || {
          invitations: { in_app: true, email: true },
          task_assignments: { in_app: true, email: true },
          project_updates: { in_app: true, email: false },
          file_comments: { in_app: true, email: true },
          mentions: { in_app: true, email: true },
          chat_messages: { in_app: true, email: false },
          video_calls: { in_app: true, email: false }
        },
        scheduling_preferences: userSettingsData[0].scheduling_preferences || {
          available_days: [],
          preferred_time_start: "09:00",
          preferred_time_end: "18:00",
          activity_types: [],
          avoid_days: []
        }
      });
    }
  }, [userSettingsData]);

  const toggleNotificationPref = (category, channel) => {
    setUserSettings(prev => ({
      ...prev,
      notification_preferences: {
        ...prev.notification_preferences,
        [category]: {
          ...prev.notification_preferences[category],
          [channel]: !prev.notification_preferences[category][channel]
        }
      }
    }));
  };

  const loadUser = async () => {
    try {
      const userData = await base44.auth.me();
      setUser(userData);
      setProfileData({
        full_name: userData.full_name ? userData.full_name.split(' ').map(word => word.charAt(0).toUpperCase() + word.slice(1).toLowerCase()).join(' ') : "",
        phone: userData.phone || "",
        user_role: userData.user_role || "BAND_MEMBER",
        profile_image: userData.profile_image || ""
      });
      setPreferences({
        theme: userData.theme || "dark",
        notifications_enabled: userData.notifications_enabled !== false,
        email_notifications: userData.email_notifications !== false
      });
      
      // Apply theme
      if (userData.theme === "light") {
        document.documentElement.classList.add("light-mode");
      } else {
        document.documentElement.classList.remove("light-mode");
      }
    } catch (e) {
      console.log("Not logged in");
    } finally {
      setIsLoading(false);
    }
  };

  const { data: templates = [] } = useQuery({
    queryKey: ["checklistTemplates"],
    queryFn: () => base44.entities.ChecklistTemplate.list(),
  });

  const createTemplateMutation = useMutation({
    mutationFn: (data) => base44.entities.ChecklistTemplate.create(data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["checklistTemplates"] });
      setIsTemplateDialogOpen(false);
      resetTemplateForm();
      toast.success("Template created!");
    },
  });

  const updateTemplateMutation = useMutation({
    mutationFn: ({ id, data }) => base44.entities.ChecklistTemplate.update(id, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["checklistTemplates"] });
      setEditingTemplate(null);
      setIsTemplateDialogOpen(false);
      resetTemplateForm();
      toast.success("Template updated!");
    },
  });

  const deleteTemplateMutation = useMutation({
    mutationFn: (id) => base44.entities.ChecklistTemplate.delete(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["checklistTemplates"] });
      toast.success("Template deleted!");
    },
  });

  const resetTemplateForm = () => {
    setTemplateFormData({
      name: "",
      description: "",
      scope: "GENERIC",
      project_type_filter: "",
      items: []
    });
    setNewItemLabel("");
  };

  const handleEditTemplate = (template) => {
    setTemplateFormData({
      name: template.name || "",
      description: template.description || "",
      scope: template.scope || "GENERIC",
      project_type_filter: template.project_type_filter || "",
      items: template.items || []
    });
    setEditingTemplate(template);
    setIsTemplateDialogOpen(true);
  };

  const handleTemplateSubmit = () => {
    if (editingTemplate) {
      updateTemplateMutation.mutate({ id: editingTemplate.id, data: templateFormData });
    } else {
      createTemplateMutation.mutate(templateFormData);
    }
  };

  const addTemplateItem = () => {
    if (!newItemLabel.trim()) return;
    setTemplateFormData(prev => ({
      ...prev,
      items: [...prev.items, { label: newItemLabel.trim() }]
    }));
    setNewItemLabel("");
  };

  const removeTemplateItem = (index) => {
    setTemplateFormData(prev => ({
      ...prev,
      items: prev.items.filter((_, i) => i !== index)
    }));
  };

  const importDefaultTemplates = async () => {
    for (const template of DEFAULT_TEMPLATES) {
      const exists = templates.some(t => t.name === template.name);
      if (!exists) {
        await base44.entities.ChecklistTemplate.create(template);
      }
    }
    queryClient.invalidateQueries({ queryKey: ["checklistTemplates"] });
    toast.success("Default templates imported!");
  };

  const handleImageUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setIsUploadingImage(true);
    try {
      const { file_url } = await base44.integrations.Core.UploadFile({ file });
      setProfileData({ ...profileData, profile_image: file_url });
      toast.success("Image uploaded!");
    } catch (error) {
      toast.error("Failed to upload image");
    } finally {
      setIsUploadingImage(false);
    }
  };

  const saveProfile = async () => {
    try {
      await base44.auth.updateMe(profileData);
      toast.success("Profile updated!");
      loadUser();
    } catch (error) {
      toast.error("Failed to update profile");
    }
  };

  const savePreferences = async () => {
    try {
      await base44.auth.updateMe(preferences);
      
      // Apply theme immediately
      if (preferences.theme === "light") {
        document.documentElement.classList.add("light-mode");
      } else {
        document.documentElement.classList.remove("light-mode");
      }

      // Save or update user settings
      if (userSettingsData.length > 0) {
        await base44.entities.UserSettings.update(userSettingsData[0].id, {
          ...userSettings,
          user_id: user.id
        });
      } else {
        await base44.entities.UserSettings.create({
          ...userSettings,
          user_id: user.id
        });
      }

      queryClient.invalidateQueries({ queryKey: ["userSettings"] });
      toast.success("Preferences updated!");
      loadUser();
    } catch (error) {
      toast.error("Failed to update preferences");
    }
  };

  if (isLoading) {
    return (
      <div className="flex items-center justify-center min-h-96">
        <Loader2 className="h-8 w-8 animate-spin text-amber-500" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <h1 className="text-3xl font-bold text-white tracking-tight">Settings</h1>
        <p className="text-zinc-500 mt-1">Manage your account and preferences</p>
      </div>

      <Tabs defaultValue="profile" className="space-y-6">
        <TabsList className="bg-zinc-900 border border-zinc-800 p-1">
          <TabsTrigger value="profile" className="data-[state=active]:bg-amber-500 data-[state=active]:text-black">
            <User className="h-4 w-4 mr-2" />
            Profile
          </TabsTrigger>
          <TabsTrigger value="preferences" className="data-[state=active]:bg-amber-500 data-[state=active]:text-black">
            <Palette className="h-4 w-4 mr-2" />
            Preferences
          </TabsTrigger>
          <TabsTrigger value="templates" className="data-[state=active]:bg-amber-500 data-[state=active]:text-black">
            <ListChecks className="h-4 w-4 mr-2" />
            Templates
          </TabsTrigger>
        </TabsList>

        {/* Profile Tab */}
        <TabsContent value="profile" className="space-y-6">
          <Card className="bg-zinc-900/50 border-zinc-800">
            <CardHeader>
              <CardTitle className="text-white">Profile Information</CardTitle>
              <CardDescription className="text-zinc-500">
                Update your personal information
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-6">
              <div className="flex items-center gap-6">
                <div className="relative">
                  <Avatar className="h-20 w-20 border-2 border-zinc-700">
                    <AvatarImage src={profileData.profile_image || user?.profile_image} />
                    <AvatarFallback className="bg-zinc-800 text-amber-500 text-2xl">
                      {user?.full_name?.charAt(0) || user?.email?.charAt(0)}
                    </AvatarFallback>
                  </Avatar>
                  <label className="absolute bottom-0 right-0 cursor-pointer">
                    <input
                      type="file"
                      accept="image/*"
                      onChange={handleImageUpload}
                      className="hidden"
                      disabled={isUploadingImage}
                    />
                    <div className="h-7 w-7 rounded-full bg-amber-500 hover:bg-amber-600 text-black flex items-center justify-center border-2 border-zinc-900 transition-colors">
                      {isUploadingImage ? (
                        <Loader2 className="h-3 w-3 animate-spin" />
                      ) : (
                        <Camera className="h-3 w-3" />
                      )}
                    </div>
                  </label>
                </div>
                <div>
                  <h3 className="font-semibold text-white">{user?.full_name ? user.full_name.split(' ').map(word => word.charAt(0).toUpperCase() + word.slice(1).toLowerCase()).join(' ') : "User"}</h3>
                  <p className="text-sm text-zinc-500">{user?.email}</p>
                  <Badge className={cn(
                    "mt-2",
                    user?.user_role === "LABEL_ADMIN" ? "bg-amber-500/20 text-amber-400" :
                    user?.user_role === "ARTIST" ? "bg-purple-500/20 text-purple-400" :
                    "bg-zinc-500/20 text-zinc-400"
                  )}>
                    {user?.user_role || "User"}
                  </Badge>
                </div>
              </div>

              <div className="grid sm:grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label className="text-zinc-400">Full Name</Label>
                  <Input
                    value={profileData.full_name}
                    onChange={(e) => setProfileData({ ...profileData, full_name: e.target.value })}
                    className="bg-zinc-800 border-zinc-700 text-white"
                  />
                </div>
                <div className="space-y-2">
                  <Label className="text-zinc-400">Phone</Label>
                  <Input
                    value={profileData.phone}
                    onChange={(e) => setProfileData({ ...profileData, phone: e.target.value })}
                    placeholder="+1 234 567 8900"
                    className="bg-zinc-800 border-zinc-700 text-white"
                  />
                </div>
              </div>

              <div className="space-y-2">
                <Label className="text-zinc-400">Email</Label>
                <Input
                  value={user?.email || ""}
                  disabled
                  className="bg-zinc-800/50 border-zinc-700 text-zinc-500"
                />
                <p className="text-xs text-zinc-600">Email cannot be changed</p>
              </div>

              <div className="flex items-center gap-3">
                <Button onClick={saveProfile} className="bg-amber-500 hover:bg-amber-600 text-black">
                  <Save className="h-4 w-4 mr-2" />
                  Save Changes
                </Button>
                <Button 
                  onClick={() => base44.auth.logout()} 
                  variant="outline"
                  className="border-red-500/50 text-red-400 hover:bg-red-500/10 hover:text-red-300"
                >
                  <LogOut className="h-4 w-4 mr-2" />
                  Log Out
                </Button>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        {/* Preferences Tab */}
        <TabsContent value="preferences" className="space-y-6">
          <Card className="bg-zinc-900/50 border-zinc-800">
            <CardHeader>
              <CardTitle className="text-white">Appearance</CardTitle>
              <CardDescription className="text-zinc-500">
                Customize how the app looks and feels
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-6">
              <div className="flex items-center justify-between">
                <div className="space-y-1">
                  <Label className="text-white">Theme</Label>
                  <p className="text-sm text-zinc-500">Choose between light and dark mode</p>
                </div>
                <Select
                  value={preferences.theme}
                  onValueChange={(value) => setPreferences({ ...preferences, theme: value })}
                >
                  <SelectTrigger className="w-32 bg-zinc-800 border-zinc-700 text-white">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent className="bg-zinc-800 border-zinc-700">
                    <SelectItem value="dark" className="text-zinc-300">🌙 Dark</SelectItem>
                    <SelectItem value="light" className="text-zinc-300">☀️ Light</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </CardContent>
          </Card>

          <Card className="bg-zinc-900/50 border-zinc-800">
            <CardHeader>
              <CardTitle className="text-white flex items-center gap-2">
                <Bell className="h-5 w-5" />
                Notification Preferences
              </CardTitle>
              <CardDescription className="text-zinc-500">
                Control how you receive notifications
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-6">
              <div className="space-y-4 pb-4 border-b border-zinc-800">
                <div className="flex items-center justify-between">
                  <div className="space-y-1">
                    <Label className="text-white">Master In-App Notifications</Label>
                    <p className="text-sm text-zinc-500">Enable or disable all in-app notifications</p>
                  </div>
                  <Switch
                    checked={userSettings.in_app_notifications_enabled}
                    onCheckedChange={(checked) =>
                      setUserSettings({ ...userSettings, in_app_notifications_enabled: checked })
                    }
                  />
                </div>

                <div className="flex items-center justify-between">
                  <div className="space-y-1">
                    <Label className="text-white">Master Email Notifications</Label>
                    <p className="text-sm text-zinc-500">Enable or disable all email notifications</p>
                  </div>
                  <Switch
                    checked={userSettings.email_notifications_enabled}
                    onCheckedChange={(checked) =>
                      setUserSettings({ ...userSettings, email_notifications_enabled: checked })
                    }
                  />
                </div>
              </div>

              <div className="space-y-4">
                <h3 className="text-sm font-medium text-zinc-400">Notification Types</h3>
                
                {[
                  { key: 'invitations', label: 'Invitations', desc: 'New band invitations' },
                  { key: 'task_assignments', label: 'Task Assignments', desc: 'When you\'re assigned a task' },
                  { key: 'project_updates', label: 'Project Updates', desc: 'Changes to projects you\'re part of' },
                  { key: 'file_comments', label: 'File Comments', desc: 'Comments on shared files' },
                  { key: 'mentions', label: 'Mentions', desc: 'When someone mentions you' },
                  { key: 'chat_messages', label: 'Chat Messages', desc: 'New messages in chat threads' },
                  { key: 'video_calls', label: 'Video Calls', desc: 'When someone starts a video call' }
                ].map(({ key, label, desc }) => (
                  <div key={key} className="flex items-start justify-between py-3 border-b border-zinc-800 last:border-0">
                    <div className="flex-1">
                      <Label className="text-white">{label}</Label>
                      <p className="text-xs text-zinc-500">{desc}</p>
                    </div>
                    <div className="flex items-center gap-4">
                      <div className="flex flex-col items-center gap-1">
                        <span className="text-xs text-zinc-500">In-App</span>
                        <Switch
                          checked={userSettings.notification_preferences[key]?.in_app ?? true}
                          onCheckedChange={() => toggleNotificationPref(key, 'in_app')}
                          disabled={!userSettings.in_app_notifications_enabled}
                        />
                      </div>
                      <div className="flex flex-col items-center gap-1">
                        <span className="text-xs text-zinc-500">Email</span>
                        <Switch
                          checked={userSettings.notification_preferences[key]?.email ?? true}
                          onCheckedChange={() => toggleNotificationPref(key, 'email')}
                          disabled={!userSettings.email_notifications_enabled}
                        />
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>

          <Card className="bg-zinc-900/50 border-zinc-800">
            <CardHeader>
              <CardTitle className="text-white">Event Reminders</CardTitle>
              <CardDescription className="text-zinc-500">
                Set default reminder time for calendar events
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-2">
                <Label className="text-white">Default Reminder Time</Label>
                <Select
                  value={userSettings.default_event_reminder_minutes?.toString() || "60"}
                  onValueChange={(value) => 
                    setUserSettings({ ...userSettings, default_event_reminder_minutes: parseInt(value) })
                  }
                >
                  <SelectTrigger className="bg-zinc-800 border-zinc-700 text-white">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent className="bg-zinc-800 border-zinc-700">
                    <SelectItem value="15" className="text-zinc-300">15 minutes before</SelectItem>
                    <SelectItem value="30" className="text-zinc-300">30 minutes before</SelectItem>
                    <SelectItem value="60" className="text-zinc-300">1 hour before</SelectItem>
                    <SelectItem value="120" className="text-zinc-300">2 hours before</SelectItem>
                    <SelectItem value="1440" className="text-zinc-300">1 day before</SelectItem>
                  </SelectContent>
                </Select>
                <p className="text-xs text-zinc-600">This will be used as default when creating new events</p>
              </div>
              <div className="flex items-center justify-between">
                <div className="space-y-1">
                  <Label className="text-white">In-App Event Reminders</Label>
                  <p className="text-sm text-zinc-500">Receive reminder notifications in the app</p>
                </div>
                <Switch
                  checked={userSettings.in_app_notifications_enabled}
                  onCheckedChange={(checked) => 
                    setUserSettings({ ...userSettings, in_app_notifications_enabled: checked })
                  }
                />
              </div>
            </CardContent>
          </Card>

          <Card className="bg-zinc-900/50 border-zinc-800">
            <CardHeader>
              <CardTitle className="text-white">Scheduling Preferences</CardTitle>
              <CardDescription className="text-zinc-500">
                Help AI Schedule learn your availability patterns
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-2">
                <Label className="text-white">Available Days</Label>
                <p className="text-xs text-zinc-600 mb-2">Select days you're typically available for events</p>
                <div className="flex flex-wrap gap-2">
                  {['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'].map(day => (
                    <Button
                      key={day}
                      size="sm"
                      variant={userSettings.scheduling_preferences?.available_days?.includes(day) ? "default" : "outline"}
                      className={cn(
                        userSettings.scheduling_preferences?.available_days?.includes(day) 
                          ? "bg-amber-500 text-black hover:bg-amber-600" 
                          : "border-zinc-700 text-zinc-400 hover:text-white"
                      )}
                      onClick={() => {
                        const days = userSettings.scheduling_preferences?.available_days || [];
                        const newDays = days.includes(day) 
                          ? days.filter(d => d !== day)
                          : [...days, day];
                        setUserSettings({
                          ...userSettings,
                          scheduling_preferences: {
                            ...userSettings.scheduling_preferences,
                            available_days: newDays
                          }
                        });
                      }}
                    >
                      {day.slice(0, 3)}
                    </Button>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label className="text-white">Preferred Start Time</Label>
                  <Input
                    type="time"
                    value={userSettings.scheduling_preferences?.preferred_time_start || "09:00"}
                    onChange={(e) => setUserSettings({
                      ...userSettings,
                      scheduling_preferences: {
                        ...userSettings.scheduling_preferences,
                        preferred_time_start: e.target.value
                      }
                    })}
                    className="bg-zinc-800 border-zinc-700 text-white"
                  />
                </div>
                <div className="space-y-2">
                  <Label className="text-white">Preferred End Time</Label>
                  <Input
                    type="time"
                    value={userSettings.scheduling_preferences?.preferred_time_end || "18:00"}
                    onChange={(e) => setUserSettings({
                      ...userSettings,
                      scheduling_preferences: {
                        ...userSettings.scheduling_preferences,
                        preferred_time_end: e.target.value
                      }
                    })}
                    className="bg-zinc-800 border-zinc-700 text-white"
                  />
                </div>
              </div>

              <div className="space-y-2">
                <Label className="text-white">Activity Types</Label>
                <p className="text-xs text-zinc-600 mb-2">What types of events do you typically schedule?</p>
                <div className="flex flex-wrap gap-2">
                  {['REHEARSAL', 'STUDIO', 'SHOW', 'MEETING', 'CONTENT_DAY'].map(type => (
                    <Button
                      key={type}
                      size="sm"
                      variant={userSettings.scheduling_preferences?.activity_types?.includes(type) ? "default" : "outline"}
                      className={cn(
                        userSettings.scheduling_preferences?.activity_types?.includes(type)
                          ? "bg-amber-500 text-black hover:bg-amber-600"
                          : "border-zinc-700 text-zinc-400 hover:text-white"
                      )}
                      onClick={() => {
                        const types = userSettings.scheduling_preferences?.activity_types || [];
                        const newTypes = types.includes(type)
                          ? types.filter(t => t !== type)
                          : [...types, type];
                        setUserSettings({
                          ...userSettings,
                          scheduling_preferences: {
                            ...userSettings.scheduling_preferences,
                            activity_types: newTypes
                          }
                        });
                      }}
                    >
                      {type.replace('_', ' ')}
                    </Button>
                  ))}
                </div>
              </div>
            </CardContent>
          </Card>

          <Button onClick={savePreferences} className="bg-amber-500 hover:bg-amber-600 text-black">
            <Save className="h-4 w-4 mr-2" />
            Save Preferences
          </Button>
        </TabsContent>

        {/* Templates Tab */}
        <TabsContent value="templates" className="space-y-6">
          <Card className="bg-zinc-900/50 border-zinc-800">
            <CardHeader className="flex flex-row items-center justify-between">
              <div>
                <CardTitle className="text-white">Checklist Templates</CardTitle>
                <CardDescription className="text-zinc-500">
                  Create reusable checklists for projects
                </CardDescription>
              </div>
              <div className="flex gap-2">
                {templates.length === 0 && (
                  <Button
                    onClick={importDefaultTemplates}
                    variant="outline"
                    className="border-zinc-700 text-zinc-400 hover:text-white"
                  >
                    Import Defaults
                  </Button>
                )}
                <Button
                  onClick={() => setIsTemplateDialogOpen(true)}
                  className="bg-amber-500 hover:bg-amber-600 text-black"
                >
                  <Plus className="h-4 w-4 mr-2" />
                  New Template
                </Button>
              </div>
            </CardHeader>
            <CardContent>
              {templates.length === 0 ? (
                <div className="text-center py-12">
                  <ListChecks className="h-12 w-12 text-zinc-700 mx-auto mb-3" />
                  <p className="text-zinc-500">No templates yet</p>
                  <Button
                    onClick={importDefaultTemplates}
                    variant="outline"
                    size="sm"
                    className="mt-3 border-zinc-700 text-zinc-400 hover:text-white"
                  >
                    Import Default Templates
                  </Button>
                </div>
              ) : (
                <div className="grid sm:grid-cols-2 gap-4">
                  {templates.map((template) => (
                    <div
                      key={template.id}
                      className="p-4 rounded-lg bg-zinc-800/50 border border-zinc-800"
                    >
                      <div className="flex items-start justify-between mb-2">
                        <div>
                          <h4 className="font-medium text-white">{template.name}</h4>
                          <p className="text-xs text-zinc-500">
                            {template.items?.length || 0} items
                            {template.project_type_filter && ` • ${template.project_type_filter}`}
                          </p>
                        </div>
                        <div className="flex gap-1">
                          <Button
                            variant="ghost"
                            size="icon"
                            onClick={() => handleEditTemplate(template)}
                            className="h-8 w-8 text-zinc-500 hover:text-white"
                          >
                            <Edit className="h-4 w-4" />
                          </Button>
                          <Button
                            variant="ghost"
                            size="icon"
                            onClick={() => deleteTemplateMutation.mutate(template.id)}
                            className="h-8 w-8 text-zinc-500 hover:text-red-400"
                          >
                            <Trash2 className="h-4 w-4" />
                          </Button>
                        </div>
                      </div>
                      {template.description && (
                        <p className="text-sm text-zinc-400 mb-3">{template.description}</p>
                      )}
                      <div className="flex flex-wrap gap-1">
                        {template.items?.slice(0, 4).map((item, i) => (
                          <Badge key={i} variant="outline" className="border-zinc-700 text-zinc-500 text-xs">
                            {item.label}
                          </Badge>
                        ))}
                        {template.items?.length > 4 && (
                          <Badge variant="outline" className="border-zinc-700 text-zinc-500 text-xs">
                            +{template.items.length - 4} more
                          </Badge>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>

      {/* Template Dialog */}
      <Dialog open={isTemplateDialogOpen} onOpenChange={(open) => {
        if (!open) {
          setIsTemplateDialogOpen(false);
          setEditingTemplate(null);
          resetTemplateForm();
        }
      }}>
        <DialogContent className="bg-zinc-900 border-zinc-800 text-white max-w-lg max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{editingTemplate ? "Edit Template" : "New Checklist Template"}</DialogTitle>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <div className="space-y-2">
              <Label className="text-zinc-400">Template Name *</Label>
              <Input
                value={templateFormData.name}
                onChange={(e) => setTemplateFormData({ ...templateFormData, name: e.target.value })}
                placeholder="e.g., Song Release Checklist"
                className="bg-zinc-800 border-zinc-700 text-white"
              />
            </div>
            <div className="space-y-2">
              <Label className="text-zinc-400">Description</Label>
              <Textarea
                value={templateFormData.description}
                onChange={(e) => setTemplateFormData({ ...templateFormData, description: e.target.value })}
                placeholder="What is this template for?"
                className="bg-zinc-800 border-zinc-700 text-white"
              />
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label className="text-zinc-400">Scope</Label>
                <Select
                  value={templateFormData.scope}
                  onValueChange={(value) => setTemplateFormData({ ...templateFormData, scope: value })}
                >
                  <SelectTrigger className="bg-zinc-800 border-zinc-700 text-white">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent className="bg-zinc-800 border-zinc-700">
                    <SelectItem value="GENERIC" className="text-zinc-300">Generic</SelectItem>
                    <SelectItem value="PROJECT_TYPE" className="text-zinc-300">Project Type</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              {templateFormData.scope === "PROJECT_TYPE" && (
                <div className="space-y-2">
                  <Label className="text-zinc-400">Project Type</Label>
                  <Select
                    value={templateFormData.project_type_filter}
                    onValueChange={(value) => setTemplateFormData({ ...templateFormData, project_type_filter: value })}
                  >
                    <SelectTrigger className="bg-zinc-800 border-zinc-700 text-white">
                      <SelectValue placeholder="Select type" />
                    </SelectTrigger>
                    <SelectContent className="bg-zinc-800 border-zinc-700">
                      <SelectItem value="SONG" className="text-zinc-300">Song</SelectItem>
                      <SelectItem value="EP" className="text-zinc-300">EP</SelectItem>
                      <SelectItem value="ALBUM" className="text-zinc-300">Album</SelectItem>
                      <SelectItem value="SHOW" className="text-zinc-300">Show</SelectItem>
                      <SelectItem value="TOUR" className="text-zinc-300">Tour</SelectItem>
                      <SelectItem value="CAMPAIGN" className="text-zinc-300">Campaign</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              )}
            </div>

            <div className="space-y-2">
              <Label className="text-zinc-400">Checklist Items</Label>
              <div className="flex gap-2">
                <Input
                  value={newItemLabel}
                  onChange={(e) => setNewItemLabel(e.target.value)}
                  onKeyDown={(e) => e.key === "Enter" && addTemplateItem()}
                  placeholder="Add an item..."
                  className="bg-zinc-800 border-zinc-700 text-white"
                />
                <Button
                  onClick={addTemplateItem}
                  disabled={!newItemLabel.trim()}
                  className="bg-amber-500 hover:bg-amber-600 text-black"
                >
                  <Plus className="h-4 w-4" />
                </Button>
              </div>
              <div className="space-y-2 mt-3 max-h-48 overflow-y-auto">
                {templateFormData.items.map((item, index) => (
                  <div
                    key={index}
                    className="flex items-center justify-between p-2 rounded-lg bg-zinc-800/50 border border-zinc-800"
                  >
                    <span className="text-sm text-zinc-300">{item.label}</span>
                    <Button
                      variant="ghost"
                      size="icon"
                      onClick={() => removeTemplateItem(index)}
                      className="h-6 w-6 text-zinc-500 hover:text-red-400"
                    >
                      <Trash2 className="h-3 w-3" />
                    </Button>
                  </div>
                ))}
              </div>
            </div>
          </div>
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => {
                setIsTemplateDialogOpen(false);
                setEditingTemplate(null);
                resetTemplateForm();
              }}
              className="border-zinc-700 text-zinc-400 hover:text-white"
            >
              Cancel
            </Button>
            <Button
              onClick={handleTemplateSubmit}
              disabled={!templateFormData.name || templateFormData.items.length === 0}
              className="bg-amber-500 hover:bg-amber-600 text-black"
            >
              {editingTemplate ? "Save Changes" : "Create Template"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}