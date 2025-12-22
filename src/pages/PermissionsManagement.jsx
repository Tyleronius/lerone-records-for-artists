import React from "react";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import CustomRoleManager from "@/components/permissions/CustomRoleManager";
import PermissionAuditViewer from "@/components/permissions/PermissionAuditViewer";
import { Shield } from "lucide-react";

export default function PermissionsManagement() {
  return (
    <div className="space-y-6">
      <div className="flex items-center gap-3">
        <Shield className="h-8 w-8 text-amber-500" />
        <div>
          <h1 className="text-3xl font-bold text-white">Permissions Management</h1>
          <p className="text-zinc-500">Configure roles and track access changes</p>
        </div>
      </div>

      <Tabs defaultValue="roles" className="space-y-6">
        <TabsList className="bg-zinc-900 border border-zinc-800">
          <TabsTrigger value="roles">Custom Roles</TabsTrigger>
          <TabsTrigger value="audit">Audit Log</TabsTrigger>
        </TabsList>

        <TabsContent value="roles">
          <CustomRoleManager />
        </TabsContent>

        <TabsContent value="audit">
          <PermissionAuditViewer />
        </TabsContent>
      </Tabs>
    </div>
  );
}