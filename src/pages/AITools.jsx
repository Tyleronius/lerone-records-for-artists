import React, { useState, useEffect } from "react";
import { base44 } from "@/api/base44Client";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Sparkles, Wand2 } from "lucide-react";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import BrandTools from "./BrandTools";
import AIFeedback from "./AIFeedback";

export default function AITools() {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold text-white tracking-tight">AI Tools</h1>
        <p className="text-zinc-500 mt-1">Brand creation, content generation, and professional feedback</p>
      </div>

      <Tabs defaultValue="brand" className="space-y-6">
        <TabsList className="bg-zinc-900 border border-zinc-800">
          <TabsTrigger value="brand" className="data-[state=active]:bg-amber-500 data-[state=active]:text-black">
            <Sparkles className="h-4 w-4 mr-2" />
            Brand Tools
          </TabsTrigger>
          <TabsTrigger value="feedback" className="data-[state=active]:bg-amber-500 data-[state=active]:text-black">
            <Wand2 className="h-4 w-4 mr-2" />
            AI Feedback
          </TabsTrigger>
        </TabsList>

        <TabsContent value="brand">
          <BrandTools />
        </TabsContent>

        <TabsContent value="feedback">
          <AIFeedback />
        </TabsContent>
      </Tabs>
    </div>
  );
}