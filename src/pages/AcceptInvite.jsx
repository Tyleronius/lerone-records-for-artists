import React, { useState, useEffect } from "react";
import { base44 } from "@/api/base44Client";
import { useAppContext } from "@/components/contexts/AppContext";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Loader2, CheckCircle2, XCircle, Mail, LogIn } from "lucide-react";
import { createPageUrl } from "@/utils";

export default function AcceptInvite() {
  const { refreshUser } = useAppContext();
  const [status, setStatus] = useState("loading"); // loading, login_required, processing, success, error
  const [message, setMessage] = useState("");
  const [user, setUser] = useState(null);

  useEffect(() => {
    checkAuthAndProcess();
  }, []);

  const checkAuthAndProcess = async () => {
    try {
      // Check if user is logged in
      const currentUser = await base44.auth.me();
      setUser(currentUser);

      // Get token from URL (check both hash and search params)
      const hashParams = new URLSearchParams(window.location.hash.split('?')[1] || '');
      const urlParams = new URLSearchParams(window.location.search);
      let token = hashParams.get("token") || urlParams.get("token");
      
      // If no token in URL, check localStorage (user may be returning from login)
      if (!token) {
        token = localStorage.getItem("pending_invite_token");
      }

      if (!token) {
        setStatus("error");
        setMessage("Invalid invite link - no token provided");
        return;
      }
      
      // Store token in case we need to redirect to login
      if (!currentUser) {
        localStorage.setItem("pending_invite_token", token);
      }

      // If logged in, process the invite
      if (currentUser) {
        await processInvite(token);
      } else {
        // Not logged in - store token and redirect to login
        localStorage.setItem("pending_invite_token", token);
        setStatus("login_required");
      }
    } catch (error) {
      // User not logged in - extract token and store it
      const hashParams = new URLSearchParams(window.location.hash.split('?')[1] || '');
      const urlParams = new URLSearchParams(window.location.search);
      const token = hashParams.get("token") || urlParams.get("token") || localStorage.getItem("pending_invite_token");
      
      if (token) {
        localStorage.setItem("pending_invite_token", token);
        setStatus("login_required");
      } else {
        setStatus("error");
        setMessage("Invalid invite link - no token provided");
      }
    }
  };

  const processInvite = async (token) => {
    setStatus("processing");
    setMessage("Accepting your invite...");

    try {
      const response = await base44.functions.invoke("acceptInvite", { token });

      if (response.data?.success) {
        setStatus("success");
        setMessage(response.data.message || "Invite accepted successfully!");
        
        // Clear stored token
        localStorage.removeItem("pending_invite_token");

        // Force full page reload to refresh all contexts and permissions
        setTimeout(() => {
          window.location.href = window.location.origin + window.location.pathname + "#/Dashboard";
          window.location.reload();
        }, 2000);
      } else {
        setStatus("error");
        setMessage(response.data?.error || "Failed to accept invite");
      }
    } catch (error) {
      console.error("Error accepting invite:", error);
      
      const errorData = error.response?.data;
      const errorMessage = errorData?.error || error.message || "Failed to accept invite";
      const requiresDifferentEmail = errorData?.requires_different_email;

      setStatus("error");
      
      if (requiresDifferentEmail) {
        setMessage(errorMessage + " Please log out and sign in with the correct email address.");
      } else {
        setMessage(errorMessage);
      }
    }
  };

  const handleLogin = () => {
    // Ensure token is stored before redirecting to login
    const hashParams = new URLSearchParams(window.location.hash.split('?')[1] || '');
    const urlParams = new URLSearchParams(window.location.search);
    const token = hashParams.get("token") || urlParams.get("token");
    
    if (token) {
      localStorage.setItem("pending_invite_token", token);
    }
    
    // Redirect to login - will return to this page after
    base44.auth.redirectToLogin(window.location.href);
  };

  const handleRetry = async () => {
    const hashParams = new URLSearchParams(window.location.hash.split('?')[1] || '');
    const urlParams = new URLSearchParams(window.location.search);
    const token = hashParams.get("token") || urlParams.get("token") || localStorage.getItem("pending_invite_token");
    
    if (token && user) {
      await processInvite(token);
    } else if (token && !user) {
      setStatus("login_required");
    } else {
      setStatus("error");
      setMessage("No valid token found. Please use the link from your email.");
    }
  };

  return (
    <div className="min-h-screen bg-zinc-950 flex items-center justify-center p-4">
      <Card className="bg-zinc-900 border-zinc-800 max-w-md w-full">
        <CardHeader className="text-center">
          <CardTitle className="text-white text-2xl">Team Invite</CardTitle>
        </CardHeader>
        <CardContent className="space-y-6">
          {status === "loading" && (
            <div className="text-center py-8">
              <Loader2 className="h-12 w-12 animate-spin text-amber-500 mx-auto mb-4" />
              <p className="text-zinc-400">Checking invite...</p>
            </div>
          )}

          {status === "login_required" && (
            <div className="text-center py-8">
              <LogIn className="h-12 w-12 text-amber-500 mx-auto mb-4" />
              <h3 className="text-xl font-semibold text-white mb-2">Login Required</h3>
              <p className="text-zinc-400 mb-6">
                Please log in or create an account to accept this team invite.
              </p>
              <Button
                onClick={handleLogin}
                className="bg-amber-500 hover:bg-amber-600 text-black w-full"
              >
                Continue to Login
              </Button>
            </div>
          )}

          {status === "processing" && (
            <div className="text-center py-8">
              <Loader2 className="h-12 w-12 animate-spin text-amber-500 mx-auto mb-4" />
              <p className="text-zinc-400">{message}</p>
            </div>
          )}

          {status === "success" && (
            <div className="text-center py-8">
              <CheckCircle2 className="h-12 w-12 text-green-500 mx-auto mb-4" />
              <h3 className="text-xl font-semibold text-white mb-2">Success!</h3>
              <p className="text-zinc-400 mb-4">{message}</p>
              <p className="text-zinc-600 text-sm">Redirecting to dashboard...</p>
            </div>
          )}

          {status === "error" && (
            <div className="text-center py-8">
              <XCircle className="h-12 w-12 text-red-500 mx-auto mb-4" />
              <h3 className="text-xl font-semibold text-white mb-2">Unable to Accept Invite</h3>
              <p className="text-zinc-400 mb-6">{message}</p>
              <div className="flex gap-2 justify-center">
                <Button
                  variant="outline"
                  onClick={() => window.location.hash = "#/Dashboard"}
                  className="border-zinc-700 text-zinc-400 hover:text-white"
                >
                  Go to Dashboard
                </Button>
                {user && (
                  <Button
                    onClick={handleRetry}
                    className="bg-amber-500 hover:bg-amber-600 text-black"
                  >
                    Try Again
                  </Button>
                )}
              </div>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}