import React from "react";
import { useAppContext } from "@/components/contexts/AppContext";
import { ShieldAlert } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";

export default function PermissionGate({ artistId, children, fallback }) {
  const { permissions } = useAppContext();

  if (!permissions) {
    return null;
  }

  const hasAccess = 
    permissions.accessibleArtistIds === "all" || 
    permissions.accessibleArtistIds?.includes(artistId);

  if (!hasAccess) {
    return fallback || (
      <div className="flex items-center justify-center min-h-96">
        <Card className="bg-zinc-900/50 border-zinc-800 max-w-md">
          <CardContent className="p-8 text-center">
            <ShieldAlert className="h-16 w-16 text-zinc-700 mx-auto mb-4" />
            <h2 className="text-xl font-semibold text-white mb-2">Access Denied</h2>
            <p className="text-zinc-500">
              You don't have permission to access this artist's information.
            </p>
          </CardContent>
        </Card>
      </div>
    );
  }

  return children;
}