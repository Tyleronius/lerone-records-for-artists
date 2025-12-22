import React from "react";
import { usePermissions } from "@/components/contexts/PermissionsContext";
import { AlertCircle } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";

export default function PermissionGate({ 
  children, 
  require = "member", 
  bandId = null,
  fallback = null 
}) {
  const { isOwner, isAdmin, isBandManager, canAccessBand, loading } = usePermissions();

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-96">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-amber-500" />
      </div>
    );
  }

  let hasPermission = false;

  switch (require) {
    case "owner":
      hasPermission = isOwner;
      break;
    case "admin":
      hasPermission = isAdmin;
      break;
    case "bandManager":
      hasPermission = bandId ? isBandManager(bandId) : false;
      break;
    case "bandAccess":
      hasPermission = bandId ? canAccessBand(bandId) : false;
      break;
    case "member":
    default:
      hasPermission = true;
      break;
  }

  if (!hasPermission) {
    if (fallback) return fallback;
    
    return (
      <Card className="bg-zinc-900/50 border-zinc-800">
        <CardContent className="flex flex-col items-center justify-center py-16">
          <AlertCircle className="h-16 w-16 text-red-500 mb-4" />
          <h3 className="text-xl font-semibold text-white mb-2">Access Denied</h3>
          <p className="text-zinc-500 text-center">
            You don't have permission to access this resource.
          </p>
        </CardContent>
      </Card>
    );
  }

  return <>{children}</>;
}