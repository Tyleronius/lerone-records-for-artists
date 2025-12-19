import React, { useState, useEffect, useRef } from "react";
import { base44 } from "@/api/base44Client";
import { 
  Sparkles, 
  X, 
  Send, 
  Loader2, 
  Minimize2, 
  Maximize2,
  Calendar,
  Music,
  Users,
  MessageSquare,
  TrendingUp
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import ReactMarkdown from "react-markdown";

const QUICK_ACTIONS = [
  { icon: Calendar, label: "Schedule a meeting", query: "Help me schedule a meeting" },
  { icon: Music, label: "Create a project", query: "Guide me through creating a new project" },
  { icon: MessageSquare, label: "Draft social post", query: "Help me draft a social media post" },
  { icon: TrendingUp, label: "Analyze progress", query: "Show me progress on current projects" }
];

export default function AIAssistant({ currentPage, user }) {
  const [isOpen, setIsOpen] = useState(false);
  const [isMinimized, setIsMinimized] = useState(false);
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [suggestions, setSuggestions] = useState([]);
  const messagesEndRef = useRef(null);

  useEffect(() => {
    if (isOpen && messages.length === 0) {
      loadProactiveSuggestions();
    }
  }, [isOpen]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  const loadProactiveSuggestions = async () => {
    try {
      const response = await base44.functions.invoke("aiAssistant", {
        action: "get_suggestions",
        userId: user?.id,
        currentPage
      });
      setSuggestions(response.data.suggestions || []);
    } catch (error) {
      console.error("Failed to load suggestions:", error);
    }
  };

  const sendMessage = async (messageText) => {
    if (!messageText.trim()) return;

    const userMessage = { role: "user", content: messageText };
    setMessages(prev => [...prev, userMessage]);
    setInput("");
    setIsLoading(true);

    try {
      const response = await base44.functions.invoke("aiAssistant", {
        action: "chat",
        message: messageText,
        userId: user?.id,
        currentPage,
        conversationHistory: messages
      });

      const aiMessage = { 
        role: "assistant", 
        content: response.data.response,
        suggestions: response.data.suggestions || []
      };
      setMessages(prev => [...prev, aiMessage]);
    } catch (error) {
      setMessages(prev => [...prev, { 
        role: "assistant", 
        content: "I apologize, but I encountered an error. Please try again." 
      }]);
    } finally {
      setIsLoading(false);
    }
  };

  const handleQuickAction = (query) => {
    sendMessage(query);
  };

  if (!isOpen) {
    return (
      <Button
        onClick={() => setIsOpen(true)}
        className="fixed bottom-6 right-6 h-14 w-14 rounded-full shadow-2xl bg-gradient-to-br from-amber-500 to-amber-600 hover:from-amber-600 hover:to-amber-700 text-black z-50 group"
      >
        <Sparkles className="h-6 w-6 group-hover:scale-110 transition-transform" />
        {suggestions.length > 0 && (
          <span className="absolute -top-1 -right-1 h-5 w-5 bg-red-500 rounded-full text-white text-xs flex items-center justify-center animate-pulse">
            {suggestions.length}
          </span>
        )}
      </Button>
    );
  }

  return (
    <div className={cn(
      "fixed bottom-6 right-6 bg-zinc-900 border border-zinc-800 rounded-2xl shadow-2xl z-50 flex flex-col overflow-hidden transition-all",
      isMinimized ? "h-16 w-80" : "h-[600px] w-96"
    )}>
      {/* Header */}
      <div className="flex items-center justify-between p-4 border-b border-zinc-800 bg-gradient-to-r from-zinc-900 to-zinc-800">
        <div className="flex items-center gap-2">
          <div className="h-8 w-8 rounded-full bg-gradient-to-br from-amber-500 to-amber-600 flex items-center justify-center">
            <Sparkles className="h-4 w-4 text-black" />
          </div>
          <div>
            <h3 className="font-semibold text-white text-sm">AI Assistant</h3>
            <p className="text-xs text-zinc-500">Always here to help</p>
          </div>
        </div>
        <div className="flex items-center gap-1">
          <Button
            variant="ghost"
            size="icon"
            onClick={() => setIsMinimized(!isMinimized)}
            className="h-8 w-8 text-zinc-400 hover:text-white"
          >
            {isMinimized ? <Maximize2 className="h-4 w-4" /> : <Minimize2 className="h-4 w-4" />}
          </Button>
          <Button
            variant="ghost"
            size="icon"
            onClick={() => setIsOpen(false)}
            className="h-8 w-8 text-zinc-400 hover:text-white"
          >
            <X className="h-4 w-4" />
          </Button>
        </div>
      </div>

      {!isMinimized && (
        <>
          {/* Messages */}
          <ScrollArea className="flex-1 p-4">
            <div className="space-y-4">
              {messages.length === 0 ? (
                <div className="text-center py-8">
                  <div className="h-16 w-16 rounded-full bg-gradient-to-br from-amber-500/20 to-amber-600/20 flex items-center justify-center mx-auto mb-4">
                    <Sparkles className="h-8 w-8 text-amber-500" />
                  </div>
                  <h4 className="font-semibold text-white mb-2">How can I help you today?</h4>
                  <p className="text-sm text-zinc-500 mb-4">I can assist with projects, scheduling, and more</p>
                  
                  {/* Proactive Suggestions */}
                  {suggestions.length > 0 && (
                    <div className="space-y-2 mt-6">
                      <p className="text-xs font-medium text-zinc-400 text-left">💡 Suggestions for you:</p>
                      {suggestions.map((suggestion, i) => (
                        <button
                          key={i}
                          onClick={() => sendMessage(suggestion.query)}
                          className="w-full text-left p-3 rounded-lg bg-amber-500/10 border border-amber-500/30 hover:bg-amber-500/20 transition-colors"
                        >
                          <p className="text-sm text-white font-medium">{suggestion.title}</p>
                          <p className="text-xs text-zinc-400 mt-1">{suggestion.description}</p>
                        </button>
                      ))}
                    </div>
                  )}
                  
                  {/* Quick Actions */}
                  <div className="grid grid-cols-2 gap-2 mt-6">
                    {QUICK_ACTIONS.map((action, i) => (
                      <button
                        key={i}
                        onClick={() => handleQuickAction(action.query)}
                        className="p-3 rounded-lg bg-zinc-800 hover:bg-zinc-700 transition-colors text-left"
                      >
                        <action.icon className="h-4 w-4 text-amber-500 mb-2" />
                        <p className="text-xs text-white font-medium">{action.label}</p>
                      </button>
                    ))}
                  </div>
                </div>
              ) : (
                messages.map((msg, i) => (
                  <div
                    key={i}
                    className={cn(
                      "flex gap-2",
                      msg.role === "user" ? "justify-end" : "justify-start"
                    )}
                  >
                    {msg.role === "assistant" && (
                      <div className="h-8 w-8 rounded-full bg-gradient-to-br from-amber-500 to-amber-600 flex items-center justify-center flex-shrink-0">
                        <Sparkles className="h-4 w-4 text-black" />
                      </div>
                    )}
                    <div className={cn(
                      "max-w-[80%] rounded-2xl px-4 py-2",
                      msg.role === "user"
                        ? "bg-amber-500 text-black"
                        : "bg-zinc-800 text-zinc-200"
                    )}>
                      <ReactMarkdown 
                        className="text-sm prose prose-sm prose-invert max-w-none [&>*:first-child]:mt-0 [&>*:last-child]:mb-0"
                        components={{
                          p: ({ children }) => <p className="my-1">{children}</p>,
                          ul: ({ children }) => <ul className="my-1 ml-4 list-disc">{children}</ul>,
                          li: ({ children }) => <li className="my-0.5">{children}</li>,
                          strong: ({ children }) => <strong className="font-semibold">{children}</strong>,
                        }}
                      >
                        {msg.content}
                      </ReactMarkdown>
                      {msg.suggestions && msg.suggestions.length > 0 && (
                        <div className="mt-3 space-y-2 pt-3 border-t border-zinc-700">
                          {msg.suggestions.map((s, idx) => (
                            <button
                              key={idx}
                              onClick={() => sendMessage(s.query)}
                              className="w-full text-left p-2 rounded-lg bg-zinc-700/50 hover:bg-zinc-700 transition-colors text-xs"
                            >
                              {s.title}
                            </button>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>
                ))
              )}
              {isLoading && (
                <div className="flex gap-2 items-center">
                  <div className="h-8 w-8 rounded-full bg-gradient-to-br from-amber-500 to-amber-600 flex items-center justify-center">
                    <Sparkles className="h-4 w-4 text-black" />
                  </div>
                  <div className="bg-zinc-800 rounded-2xl px-4 py-2">
                    <Loader2 className="h-4 w-4 text-amber-500 animate-spin" />
                  </div>
                </div>
              )}
              <div ref={messagesEndRef} />
            </div>
          </ScrollArea>

          {/* Input */}
          <div className="p-4 border-t border-zinc-800">
            <div className="flex gap-2">
              <Input
                value={input}
                onChange={(e) => setInput(e.target.value)}
                onKeyDown={(e) => e.key === "Enter" && !e.shiftKey && sendMessage(input)}
                placeholder="Ask me anything..."
                className="bg-zinc-800 border-zinc-700 text-white placeholder:text-zinc-500"
                disabled={isLoading}
              />
              <Button
                onClick={() => sendMessage(input)}
                disabled={!input.trim() || isLoading}
                className="bg-amber-500 hover:bg-amber-600 text-black"
              >
                <Send className="h-4 w-4" />
              </Button>
            </div>
          </div>
        </>
      )}
    </div>
  );
}