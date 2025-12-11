import React from "react";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { Lock } from "lucide-react";

const ACCESS_LEVEL_PERMISSIONS = {
  OWNER: {
    can_view_files: true,
    can_upload_files: true,
    can_delete_files: true,
    can_comment: true,
    can_edit_tasks: true,
    can_manage_collaborators: true,
    can_edit_project: true
  },
  ADMIN: {
    can_view_files: true,
    can_upload_files: true,
    can_delete_files: true,
    can_comment: true,
    can_edit_tasks: true,
    can_manage_collaborators: true,
    can_edit_project: true
  },
  EDITOR: {
    can_view_files: true,
    can_upload_files: true,
    can_delete_files: false,
    can_comment: true,
    can_edit_tasks: true,
    can_manage_collaborators: false,
    can_edit_project: false
  },
  CONTRIBUTOR: {
    can_view_files: true,
    can_upload_files: true,
    can_delete_files: false,
    can_comment: true,
    can_edit_tasks: false,
    can_manage_collaborators: false,
    can_edit_project: false
  },
  VIEWER: {
    can_view_files: true,
    can_upload_files: false,
    can_delete_files: false,
    can_comment: true,
    can_edit_tasks: false,
    can_manage_collaborators: false,
    can_edit_project: false
  }
};

export const hasPermission = (collaborator, permission) => {
  if (!collaborator) return false;
  
  // Check access level first
  if (collaborator.access_level) {
    const levelPermissions = ACCESS_LEVEL_PERMISSIONS[collaborator.access_level];
    if (levelPermissions && levelPermissions[permission]) {
      return true;
    }
  }
  
  // Fallback to custom permissions
  return collaborator.permissions?.[permission] || false;
};

export const getUserCollaborator = (collaborators, userId) => {
  return collaborators?.find(c => c.user_id === userId && c.status === "ACCEPTED");
};

export default function PermissionGate({ 
  children, 
  permission, 
  collaborator,
  fallback = null,
  showLock = true
}) {
  const hasAccess = hasPermission(collaborator, permission);

  if (hasAccess) {
    return <>{children}</>;
  }

  if (showLock) {
    return (
      <TooltipProvider>
        <Tooltip>
          <TooltipTrigger asChild>
            <div className="relative opacity-50 cursor-not-allowed">
              <div className="pointer-events-none">
                {children}
              </div>
              <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2">
                <Lock className="h-6 w-6 text-zinc-600" />
              </div>
            </div>
          </TooltipTrigger>
          <TooltipContent>
            <p>You don't have permission to perform this action</p>
          </TooltipContent>
        </Tooltip>
      </TooltipProvider>
    );
  }

  return fallback;
}