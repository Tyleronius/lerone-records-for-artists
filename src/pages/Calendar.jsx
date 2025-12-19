import React, { useState, useEffect } from "react";
import { base44 } from "@/api/base44Client";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import {
  format,
  startOfMonth,
  endOfMonth,
  eachDayOfInterval,
  isSameMonth,
  isSameDay,
  addMonths,
  subMonths,
  parseISO,
  isToday
} from "date-fns";
import {
  ChevronLeft,
  ChevronRight,
  Plus,
  Calendar as CalendarIcon,
  Clock,
  MapPin,
  Users,
  Edit,
  Trash2,
  MoreVertical,
  Loader2,
  Sparkles,
  Eye,
  EyeOff,
  Video,
  Copy
} from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import { ScrollArea } from "@/components/ui/scroll-area";
import { cn } from "@/lib/utils";
import { createPageUrl } from "@/utils";
import { toast } from "sonner";

const EVENT_TYPES = ["REHEARSAL", "STUDIO", "SHOW", "MEETING", "VIRTUAL_MEETING", "CONTENT_DAY", "OTHER"];

export default function Calendar() {
  const [currentMonth, setCurrentMonth] = useState(new Date());
  const [selectedDate, setSelectedDate] = useState(null);
  const [isEventDialogOpen, setIsEventDialogOpen] = useState(false);
  const [editingEvent, setEditingEvent] = useState(null);
  const [selectedEvent, setSelectedEvent] = useState(null);
  const [isGenerating, setIsGenerating] = useState(false);
  const [formData, setFormData] = useState({
    title: "",
    description: "",
    type: "OTHER",
    start_datetime: "",
    end_datetime: "",
    location: "",
    artist_id: "",
    visibility: "TEAM",
    reminder_minutes: null,
    is_virtual_meeting: false,
    lobby_enabled: false
  });

  const queryClient = useQueryClient();

  const [user, setUser] = useState(null);

  useEffect(() => {
    base44.auth.me().then(setUser).catch(() => {});
  }, []);

  const { data: bandMembers = [] } = useQuery({
    queryKey: ["bandMembers"],
    queryFn: () => base44.entities.BandMember.list(),
  });

  const isAdmin = user?.user_role === "LABEL_ADMIN";
  const userArtistIds = isAdmin ? [] : bandMembers.filter(m => m.user_id === user?.id).map(m => m.artist_id);
  const isBandMember = isAdmin || userArtistIds.length > 0;

  const { data: events = [], isLoading } = useQuery({
    queryKey: ["events", userArtistIds, user?.id],
    queryFn: async () => {
      const allEvents = await base44.entities.CalendarEvent.list("start_datetime");
      // Filter to show: team events for user's artists OR personal events created by user
      return allEvents.filter(e => {
        if (isAdmin) return true;
        const isTeamEvent = e.visibility === "TEAM" && userArtistIds.includes(e.artist_id);
        const isPersonalEvent = e.visibility === "PERSONAL" && e.created_by_user_id === user?.id;
        return isTeamEvent || isPersonalEvent;
      });
    },
    enabled: !!user,
  });

  const { data: artists = [] } = useQuery({
    queryKey: ["artists", userArtistIds],
    queryFn: async () => {
      const allArtists = await base44.entities.Artist.list();
      return isAdmin ? allArtists : allArtists.filter(a => userArtistIds.includes(a.id));
    },
    enabled: !!user,
  });

  const { data: userSettingsData = [] } = useQuery({
    queryKey: ["userSettings", user?.id],
    queryFn: () => base44.entities.UserSettings.filter({ user_id: user?.id }),
    enabled: !!user?.id,
  });

  const { data: projects = [] } = useQuery({
    queryKey: ["projects", userArtistIds],
    queryFn: async () => {
      const allProjects = await base44.entities.Project.list();
      return isAdmin ? allProjects : allProjects.filter(p => userArtistIds.includes(p.artist_id));
    },
    enabled: !!user,
  });

  const createMutation = useMutation({
    mutationFn: (data) => base44.entities.CalendarEvent.create(data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["events"] });
      setIsEventDialogOpen(false);
      resetForm();
    },
  });

  const updateMutation = useMutation({
    mutationFn: ({ id, data }) => base44.entities.CalendarEvent.update(id, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["events"] });
      setEditingEvent(null);
      setIsEventDialogOpen(false);
      resetForm();
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (id) => base44.entities.CalendarEvent.delete(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["events"] });
      setSelectedEvent(null);
    },
  });

  useEffect(() => {
    if (artists.length > 0 && !formData.artist_id) {
      setFormData(prev => ({ ...prev, artist_id: artists[0].id }));
    }
  }, [artists]);

  const resetForm = () => {
    setFormData({
      title: "",
      description: "",
      type: "OTHER",
      start_datetime: "",
      end_datetime: "",
      location: "",
      artist_id: artists[0]?.id || "",
      visibility: "TEAM",
      reminder_minutes: null,
      is_virtual_meeting: false,
      lobby_enabled: false
    });
  };

  const handleDateClick = (date) => {
    setSelectedDate(date);
    const defaultReminder = userSettingsData[0]?.default_event_reminder_minutes || 60;
    setFormData(prev => ({
      ...prev,
      start_datetime: format(date, "yyyy-MM-dd'T'10:00"),
      end_datetime: format(date, "yyyy-MM-dd'T'11:00"),
      reminder_minutes: defaultReminder
    }));
    setIsEventDialogOpen(true);
  };

  const handleEditEvent = (event) => {
    setFormData({
      title: event.title || "",
      description: event.description || "",
      type: event.type || "OTHER",
      start_datetime: event.start_datetime ? format(parseISO(event.start_datetime), "yyyy-MM-dd'T'HH:mm") : "",
      end_datetime: event.end_datetime ? format(parseISO(event.end_datetime), "yyyy-MM-dd'T'HH:mm") : "",
      location: event.location || "",
      artist_id: event.artist_id || "",
      visibility: event.visibility || "TEAM",
      reminder_minutes: event.reminder_minutes || null,
      is_virtual_meeting: event.is_virtual_meeting || false,
      lobby_enabled: event.lobby_enabled || false
    });
    setEditingEvent(event);
    setSelectedEvent(null);
    setIsEventDialogOpen(true);
  };

  const handleSubmit = () => {
    const eventData = {
      ...formData,
      created_by_user_id: editingEvent?.created_by_user_id || user?.id,
      reminder_sent: false
    };
    
    // Generate room ID for virtual meetings
    if (formData.is_virtual_meeting && !editingEvent?.meeting_room_id) {
      eventData.meeting_room_id = `room_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
    }
    
    if (editingEvent) {
      updateMutation.mutate({ id: editingEvent.id, data: eventData });
    } else {
      createMutation.mutate(eventData);
    }
  };

  const generateRehearsalSchedule = async () => {
    setIsGenerating(true);
    try {
      const response = await base44.integrations.Core.InvokeLLM({
        prompt: `Generate a rehearsal schedule for next month. Create 8 rehearsal sessions spread across the month, 
        focusing on evenings (6 PM - 9 PM) and weekends. 
        Today's date is ${format(new Date(), "yyyy-MM-dd")}.
        Generate sessions for the next 30 days.`,
        response_json_schema: {
          type: "object",
          properties: {
            rehearsals: {
              type: "array",
              items: {
                type: "object",
                properties: {
                  title: { type: "string" },
                  date: { type: "string" },
                  start_time: { type: "string" },
                  end_time: { type: "string" }
                }
              }
            }
          }
        }
      });

      if (response.rehearsals) {
        for (const rehearsal of response.rehearsals) {
          await base44.entities.CalendarEvent.create({
            title: rehearsal.title || "Rehearsal",
            type: "REHEARSAL",
            start_datetime: `${rehearsal.date}T${rehearsal.start_time}`,
            end_datetime: `${rehearsal.date}T${rehearsal.end_time}`,
            artist_id: artists[0]?.id
          });
        }
        queryClient.invalidateQueries({ queryKey: ["events"] });
      }
    } catch (error) {
      console.error("Error generating schedule:", error);
    } finally {
      setIsGenerating(false);
    }
  };

  const monthStart = startOfMonth(currentMonth);
  const monthEnd = endOfMonth(currentMonth);
  const daysInMonth = eachDayOfInterval({ start: monthStart, end: monthEnd });

  // Get day names
  const dayNames = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

  // Add padding days at the start
  const startPadding = monthStart.getDay();
  const paddedDays = [...Array(startPadding).fill(null), ...daysInMonth];

  const getEventsForDay = (date) => {
    return events.filter(event => {
      const eventDate = parseISO(event.start_datetime);
      return isSameDay(eventDate, date);
    });
  };

  const getEventTypeColor = (type) => {
    const colors = {
      REHEARSAL: "bg-blue-500",
      STUDIO: "bg-purple-500",
      SHOW: "bg-amber-500",
      MEETING: "bg-green-500",
      CONTENT_DAY: "bg-pink-500",
      OTHER: "bg-zinc-500",
    };
    return colors[type] || colors.OTHER;
  };

  const getEventTypeBadgeColor = (type) => {
    const colors = {
      REHEARSAL: "bg-blue-500/20 text-blue-400 border-blue-500/30",
      STUDIO: "bg-purple-500/20 text-purple-400 border-purple-500/30",
      SHOW: "bg-amber-500/20 text-amber-400 border-amber-500/30",
      MEETING: "bg-green-500/20 text-green-400 border-green-500/30",
      CONTENT_DAY: "bg-pink-500/20 text-pink-400 border-pink-500/30",
      OTHER: "bg-zinc-500/20 text-zinc-400 border-zinc-500/30",
    };
    return colors[type] || colors.OTHER;
  };

  // Upcoming events list
  const upcomingEvents = events
    .filter(e => new Date(e.start_datetime) >= new Date())
    .sort((a, b) => new Date(a.start_datetime) - new Date(b.start_datetime))
    .slice(0, 10);

  if (!isBandMember) {
    return (
      <div className="flex items-center justify-center min-h-96">
        <div className="text-center">
          <CalendarIcon className="h-16 w-16 text-zinc-700 mx-auto mb-4" />
          <h2 className="text-xl font-semibold text-white mb-2">Access Restricted</h2>
          <p className="text-zinc-500">You need to be assigned to an artist to access the calendar.</p>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold text-white tracking-tight">Calendar</h1>
          <p className="text-zinc-500 mt-1">Manage rehearsals, shows & events</p>
        </div>
        <div className="flex gap-2">
          <Button
            onClick={generateRehearsalSchedule}
            disabled={isGenerating}
            variant="outline"
            className="border-amber-500/30 text-amber-400 hover:bg-amber-500/10"
          >
            {isGenerating ? (
              <Loader2 className="h-4 w-4 mr-2 animate-spin" />
            ) : (
              <Sparkles className="h-4 w-4 mr-2" />
            )}
            AI Schedule
          </Button>
          <Button
            onClick={() => {
              resetForm();
              setIsEventDialogOpen(true);
            }}
            className="bg-gradient-to-r from-[#D4AF37] to-[#C9A66C] hover:from-[#C9A66C] hover:to-[#D4AF37] text-black font-semibold"
          >
            <Plus className="h-4 w-4 mr-2" />
            Add Event
          </Button>
        </div>
      </div>

      <div className="grid lg:grid-cols-3 gap-6">
        {/* Calendar Grid */}
        <Card className="lg:col-span-2 bg-zinc-900/50 border-zinc-800">
          <CardHeader className="flex flex-row items-center justify-between pb-4">
            <CardTitle className="text-xl text-white">
              {format(currentMonth, "MMMM yyyy")}
            </CardTitle>
            <div className="flex items-center gap-2">
              <Button
                variant="outline"
                size="icon"
                onClick={() => setCurrentMonth(subMonths(currentMonth, 1))}
                className="border-zinc-700 text-zinc-400 hover:text-white"
              >
                <ChevronLeft className="h-4 w-4" />
              </Button>
              <Button
                variant="outline"
                size="sm"
                onClick={() => setCurrentMonth(new Date())}
                className="border-zinc-700 text-zinc-400 hover:text-white"
              >
                Today
              </Button>
              <Button
                variant="outline"
                size="icon"
                onClick={() => setCurrentMonth(addMonths(currentMonth, 1))}
                className="border-zinc-700 text-zinc-400 hover:text-white"
              >
                <ChevronRight className="h-4 w-4" />
              </Button>
            </div>
          </CardHeader>
          <CardContent>
            {/* Day Headers */}
            <div className="grid grid-cols-7 gap-1 mb-2">
              {dayNames.map((day) => (
                <div key={day} className="text-center text-xs font-medium text-zinc-500 py-2">
                  {day}
                </div>
              ))}
            </div>

            {/* Calendar Days */}
            <div className="grid grid-cols-7 gap-1">
              {paddedDays.map((day, index) => {
                if (!day) {
                  return <div key={`empty-${index}`} className="aspect-square" />;
                }

                const dayEvents = getEventsForDay(day);
                const isCurrentMonth = isSameMonth(day, currentMonth);
                const isCurrentDay = isToday(day);

                return (
                  <button
                    key={day.toISOString()}
                    onClick={() => handleDateClick(day)}
                    className={cn(
                      "aspect-square p-1 rounded-lg text-left transition-colors relative",
                      isCurrentMonth ? "hover:bg-zinc-800" : "opacity-30",
                      isCurrentDay && "ring-2 ring-amber-500"
                    )}
                  >
                    <span className={cn(
                      "text-sm font-medium",
                      isCurrentDay ? "text-amber-500" : "text-zinc-300"
                    )}>
                      {format(day, "d")}
                    </span>
                    <div className="flex flex-wrap gap-0.5 mt-1">
                      {dayEvents.slice(0, 3).map((event) => (
                        <div
                          key={event.id}
                          className={cn("w-1.5 h-1.5 rounded-full", getEventTypeColor(event.type))}
                        />
                      ))}
                    </div>
                  </button>
                );
              })}
            </div>
          </CardContent>
        </Card>

        {/* Upcoming Events */}
        <Card className="bg-zinc-900/50 border-zinc-800">
          <CardHeader>
            <CardTitle className="text-lg text-white">Upcoming Events</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            {upcomingEvents.length === 0 ? (
              <div className="text-center py-8">
                <CalendarIcon className="h-10 w-10 text-zinc-700 mx-auto mb-2" />
                <p className="text-sm text-zinc-500">No upcoming events</p>
              </div>
            ) : (
              upcomingEvents.map((event) => {
                const artist = artists.find(a => a.id === event.artist_id);
                return (
                  <div
                    key={event.id}
                    onClick={() => setSelectedEvent(event)}
                    className="p-3 rounded-lg bg-zinc-800/50 hover:bg-zinc-800 border border-zinc-800 cursor-pointer transition-colors"
                  >
                    <div className="flex items-start justify-between mb-2">
                      <Badge className={cn("text-xs", getEventTypeBadgeColor(event.type))}>
                        {event.type?.replace("_", " ")}
                      </Badge>
                      <span className="text-xs text-zinc-500">
                        {format(parseISO(event.start_datetime), "MMM d")}
                      </span>
                    </div>
                    <h4 className="font-medium text-white text-sm">{event.title}</h4>
                    <div className="flex items-center gap-3 mt-2 text-xs text-zinc-500">
                      <span className="flex items-center gap-1">
                        <Clock className="h-3 w-3" />
                        {format(parseISO(event.start_datetime), "h:mm a")}
                      </span>
                      {event.location && (
                        <span className="flex items-center gap-1 truncate">
                          <MapPin className="h-3 w-3" />
                          {event.location}
                        </span>
                      )}
                    </div>
                    <div className="flex items-center justify-between mt-1">
                      {artist && (
                        <p className="text-xs text-zinc-600">{artist.stage_name}</p>
                      )}
                      {event.visibility === "PERSONAL" && (
                        <Badge variant="outline" className="border-amber-500/30 text-amber-400 text-xs">
                          <EyeOff className="h-3 w-3 mr-1" />
                          Personal
                        </Badge>
                      )}
                    </div>
                  </div>
                );
              })
            )}
          </CardContent>
        </Card>
      </div>

      {/* Event Detail Modal */}
      <Dialog open={!!selectedEvent} onOpenChange={(open) => !open && setSelectedEvent(null)}>
        <DialogContent className="bg-zinc-900 border-zinc-800 text-white">
          <DialogHeader>
            <DialogTitle className="flex items-center justify-between">
              <span>{selectedEvent?.title}</span>
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button variant="ghost" size="icon" className="text-zinc-400 hover:text-white">
                    <MoreVertical className="h-4 w-4" />
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent className="bg-zinc-900 border-zinc-800">
                  <DropdownMenuItem
                    onClick={() => handleEditEvent(selectedEvent)}
                    className="text-zinc-300 hover:text-white hover:bg-zinc-800"
                  >
                    <Edit className="h-4 w-4 mr-2" />
                    Edit
                  </DropdownMenuItem>
                  <DropdownMenuItem
                    onClick={() => deleteMutation.mutate(selectedEvent.id)}
                    className="text-red-400 hover:text-red-300 hover:bg-zinc-800"
                  >
                    <Trash2 className="h-4 w-4 mr-2" />
                    Delete
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            </DialogTitle>
          </DialogHeader>
          {selectedEvent && (
            <div className="space-y-4 py-4">
              <Badge className={cn("text-xs", getEventTypeBadgeColor(selectedEvent.type))}>
                {selectedEvent.type?.replace("_", " ")}
              </Badge>
              <div className="space-y-3">
                <div className="flex items-center gap-3 text-zinc-400">
                  <CalendarIcon className="h-4 w-4" />
                  <span>
                    {format(parseISO(selectedEvent.start_datetime), "EEEE, MMMM d, yyyy")}
                  </span>
                </div>
                <div className="flex items-center gap-3 text-zinc-400">
                  <Clock className="h-4 w-4" />
                  <span>
                    {format(parseISO(selectedEvent.start_datetime), "h:mm a")}
                    {selectedEvent.end_datetime && (
                      <> - {format(parseISO(selectedEvent.end_datetime), "h:mm a")}</>
                    )}
                  </span>
                </div>
                {selectedEvent.location && (
                  <div className="flex items-center gap-3 text-zinc-400">
                    <MapPin className="h-4 w-4" />
                    <span>{selectedEvent.location}</span>
                  </div>
                )}
              </div>
              {selectedEvent.description && (
                <p className="text-zinc-400 text-sm">{selectedEvent.description}</p>
              )}
              {selectedEvent.visibility === "PERSONAL" && (
                <div className="flex items-center gap-2 text-amber-400 text-sm">
                  <EyeOff className="h-4 w-4" />
                  <span>Personal Event</span>
                </div>
              )}
              {selectedEvent.is_virtual_meeting && (
                <div className="space-y-2">
                  <div className="flex items-center gap-2 text-blue-400 text-sm">
                    <Video className="h-4 w-4" />
                    <span>Virtual Meeting</span>
                  </div>
                  <div className="flex gap-2">
                    <Button
                      size="sm"
                      className="bg-blue-500 hover:bg-blue-600 text-white"
                      onClick={() => {
                        window.open(`${window.location.origin}${createPageUrl("Messages")}?call=${selectedEvent.meeting_room_id}`, '_blank');
                      }}
                    >
                      <Video className="h-3 w-3 mr-2" />
                      Join Call
                    </Button>
                    <Button
                      size="sm"
                      variant="outline"
                      className="border-zinc-700"
                      onClick={() => {
                        navigator.clipboard.writeText(`${window.location.origin}${createPageUrl("Messages")}?call=${selectedEvent.meeting_room_id}`);
                        toast.success("Meeting link copied!");
                      }}
                    >
                      <Copy className="h-3 w-3 mr-2" />
                      Copy Link
                    </Button>
                  </div>
                </div>
              )}
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* Create/Edit Event Dialog */}
      <Dialog open={isEventDialogOpen} onOpenChange={(open) => {
        if (!open) {
          setIsEventDialogOpen(false);
          setEditingEvent(null);
          resetForm();
        }
      }}>
        <DialogContent className="bg-zinc-900 border-zinc-800 text-white max-w-lg max-h-[90vh] flex flex-col">
          <DialogHeader className="flex-shrink-0">
            <DialogTitle>{editingEvent ? "Edit Event" : "New Event"}</DialogTitle>
          </DialogHeader>
          <ScrollArea className="flex-1 overflow-y-auto px-1">
          <div className="space-y-4 py-2 md:py-4 pr-3">
            <div className="space-y-2">
              <Label className="text-zinc-400">Title *</Label>
              <Input
                value={formData.title}
                onChange={(e) => setFormData({ ...formData, title: e.target.value })}
                placeholder="Event title"
                className="bg-zinc-800 border-zinc-700 text-white"
              />
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label className="text-zinc-400">Type</Label>
                <Select
                  value={formData.type}
                  onValueChange={(value) => setFormData({ ...formData, type: value })}
                >
                  <SelectTrigger className="bg-zinc-800 border-zinc-700 text-white">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent className="bg-zinc-800 border-zinc-700">
                    {EVENT_TYPES.map((type) => (
                      <SelectItem key={type} value={type} className="text-zinc-300">
                        {type.replace("_", " ")}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label className="text-zinc-400">Artist</Label>
                <Select
                  value={formData.artist_id}
                  onValueChange={(value) => setFormData({ ...formData, artist_id: value })}
                >
                  <SelectTrigger className="bg-zinc-800 border-zinc-700 text-white">
                    <SelectValue placeholder="Select artist" />
                  </SelectTrigger>
                  <SelectContent className="bg-zinc-800 border-zinc-700">
                    {artists.map((artist) => (
                      <SelectItem key={artist.id} value={artist.id} className="text-zinc-300">
                        {artist.stage_name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>
            <div className="space-y-4">
              <div className="space-y-2">
                <Label className="text-zinc-400">Date *</Label>
                <Input
                  type="date"
                  value={formData.start_datetime.split('T')[0]}
                  onChange={(e) => {
                    const date = e.target.value;
                    const startTime = formData.start_datetime.split('T')[1] || '10:00';
                    const endTime = formData.end_datetime.split('T')[1] || '11:00';
                    setFormData({ 
                      ...formData, 
                      start_datetime: `${date}T${startTime}`,
                      end_datetime: `${date}T${endTime}`
                    });
                  }}
                  className="bg-zinc-800 border-zinc-700 text-white"
                />
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label className="text-zinc-400">Start Time *</Label>
                  <div className="flex gap-2">
                    <Select
                      value={formData.start_datetime.split('T')[1]?.split(':')[0] || '10'}
                      onValueChange={(hour) => {
                        const date = formData.start_datetime.split('T')[0] || format(new Date(), "yyyy-MM-dd");
                        const minute = formData.start_datetime.split('T')[1]?.split(':')[1] || '00';
                        setFormData({ ...formData, start_datetime: `${date}T${hour}:${minute}` });
                      }}
                    >
                      <SelectTrigger className="bg-zinc-800 border-zinc-700 text-white">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent className="bg-zinc-800 border-zinc-700">
                        {Array.from({ length: 24 }, (_, i) => i).map(hour => (
                          <SelectItem key={hour} value={hour.toString().padStart(2, '0')} className="text-zinc-300">
                            {hour.toString().padStart(2, '0')}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    <Select
                      value={formData.start_datetime.split('T')[1]?.split(':')[1] || '00'}
                      onValueChange={(minute) => {
                        const date = formData.start_datetime.split('T')[0] || format(new Date(), "yyyy-MM-dd");
                        const hour = formData.start_datetime.split('T')[1]?.split(':')[0] || '10';
                        setFormData({ ...formData, start_datetime: `${date}T${hour}:${minute}` });
                      }}
                    >
                      <SelectTrigger className="bg-zinc-800 border-zinc-700 text-white">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent className="bg-zinc-800 border-zinc-700">
                        {['00', '05', '10', '15', '20', '25', '30', '35', '40', '45', '50', '55'].map(min => (
                          <SelectItem key={min} value={min} className="text-zinc-300">
                            {min}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                </div>
                <div className="space-y-2">
                  <Label className="text-zinc-400">End Time</Label>
                  <div className="flex gap-2">
                    <Select
                      value={formData.end_datetime.split('T')[1]?.split(':')[0] || '11'}
                      onValueChange={(hour) => {
                        const date = formData.start_datetime.split('T')[0] || format(new Date(), "yyyy-MM-dd");
                        const minute = formData.end_datetime.split('T')[1]?.split(':')[1] || '00';
                        setFormData({ ...formData, end_datetime: `${date}T${hour}:${minute}` });
                      }}
                    >
                      <SelectTrigger className="bg-zinc-800 border-zinc-700 text-white">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent className="bg-zinc-800 border-zinc-700">
                        {Array.from({ length: 24 }, (_, i) => i).map(hour => (
                          <SelectItem key={hour} value={hour.toString().padStart(2, '0')} className="text-zinc-300">
                            {hour.toString().padStart(2, '0')}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    <Select
                      value={formData.end_datetime.split('T')[1]?.split(':')[1] || '00'}
                      onValueChange={(minute) => {
                        const date = formData.start_datetime.split('T')[0] || format(new Date(), "yyyy-MM-dd");
                        const hour = formData.end_datetime.split('T')[1]?.split(':')[0] || '11';
                        setFormData({ ...formData, end_datetime: `${date}T${hour}:${minute}` });
                      }}
                    >
                      <SelectTrigger className="bg-zinc-800 border-zinc-700 text-white">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent className="bg-zinc-800 border-zinc-700">
                        {['00', '05', '10', '15', '20', '25', '30', '35', '40', '45', '50', '55'].map(min => (
                          <SelectItem key={min} value={min} className="text-zinc-300">
                            {min}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                </div>
              </div>
            </div>
            <div className="space-y-2">
              <Label className="text-zinc-400">Location</Label>
              <Input
                value={formData.location}
                onChange={(e) => setFormData({ ...formData, location: e.target.value })}
                placeholder="Event location"
                className="bg-zinc-800 border-zinc-700 text-white"
              />
            </div>
            <div className="space-y-2">
              <Label className="text-zinc-400">Description</Label>
              <Textarea
                value={formData.description}
                onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                placeholder="Event details..."
                className="bg-zinc-800 border-zinc-700 text-white"
              />
            </div>
            <div className="space-y-4">
              <div className="flex items-center justify-between p-4 rounded-lg bg-zinc-800/50 border border-zinc-700">
                <div className="flex items-center gap-3">
                  {formData.visibility === "TEAM" ? (
                    <Eye className="h-5 w-5 text-green-400" />
                  ) : (
                    <EyeOff className="h-5 w-5 text-amber-400" />
                  )}
                  <div>
                    <Label className="text-white font-medium">Team Event</Label>
                    <p className="text-xs text-zinc-500 mt-0.5">
                      {formData.visibility === "TEAM" 
                        ? "Visible to all team members" 
                        : "Personal event - only you can see this"}
                    </p>
                  </div>
                </div>
                <Switch
                  checked={formData.visibility === "TEAM"}
                  onCheckedChange={(checked) => 
                    setFormData({ ...formData, visibility: checked ? "TEAM" : "PERSONAL" })
                  }
                />
              </div>

              <div className="space-y-2">
                <Label className="text-zinc-400">Reminder</Label>
                <Select
                  value={formData.reminder_minutes?.toString() || "none"}
                  onValueChange={(value) => 
                    setFormData({ ...formData, reminder_minutes: value === "none" ? null : parseInt(value) })
                  }
                >
                  <SelectTrigger className="bg-zinc-800 border-zinc-700 text-white">
                    <SelectValue placeholder="No reminder" />
                  </SelectTrigger>
                  <SelectContent className="bg-zinc-800 border-zinc-700">
                    <SelectItem value="none" className="text-zinc-300">No reminder</SelectItem>
                    <SelectItem value="15" className="text-zinc-300">15 minutes before</SelectItem>
                    <SelectItem value="30" className="text-zinc-300">30 minutes before</SelectItem>
                    <SelectItem value="60" className="text-zinc-300">1 hour before</SelectItem>
                    <SelectItem value="120" className="text-zinc-300">2 hours before</SelectItem>
                    <SelectItem value="1440" className="text-zinc-300">1 day before</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div className="flex items-center justify-between p-4 rounded-lg bg-zinc-800/50 border border-zinc-700">
                <div className="flex items-center gap-3">
                  <Video className="h-5 w-5 text-blue-400" />
                  <div>
                    <Label className="text-white font-medium">Virtual Meeting</Label>
                    <p className="text-xs text-zinc-500 mt-0.5">
                      {formData.is_virtual_meeting 
                        ? "Video call link will be generated" 
                        : "In-person event"}
                    </p>
                  </div>
                </div>
                <Switch
                  checked={formData.is_virtual_meeting}
                  onCheckedChange={(checked) => {
                    setFormData({ ...formData, is_virtual_meeting: checked });
                    if (checked) setFormData(prev => ({ ...prev, type: "VIRTUAL_MEETING" }));
                  }}
                />
              </div>

              {formData.is_virtual_meeting && (
                <div className="flex items-center justify-between p-4 rounded-lg bg-zinc-800/50 border border-zinc-700">
                  <div className="flex items-center gap-3">
                    <Clock className="h-5 w-5 text-amber-400" />
                    <div>
                      <Label className="text-white font-medium">Enable Waiting Room</Label>
                      <p className="text-xs text-zinc-500 mt-0.5">
                        Participants wait for host to admit them
                      </p>
                    </div>
                  </div>
                  <Switch
                    checked={formData.lobby_enabled}
                    onCheckedChange={(checked) => setFormData({ ...formData, lobby_enabled: checked })}
                  />
                </div>
              )}
            </div>
          </div>
          </ScrollArea>
          <DialogFooter className="flex-shrink-0 mt-2">
            <Button
              variant="outline"
              onClick={() => {
                setIsEventDialogOpen(false);
                setEditingEvent(null);
                resetForm();
              }}
              className="border-zinc-700 text-zinc-400 hover:text-white"
            >
              Cancel
            </Button>
            <Button
              onClick={handleSubmit}
              disabled={!formData.title || !formData.start_datetime}
              className="bg-amber-500 hover:bg-amber-600 text-black"
            >
              {editingEvent ? "Save Changes" : "Create Event"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}