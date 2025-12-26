import React from "react";

/**
 * PermissionGate - No permissions enforced, always renders children
 */
export default function PermissionGate({ children }) {
  return <>{children}</>;
}