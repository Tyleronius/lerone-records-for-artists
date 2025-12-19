import React, { useState, useEffect } from "react";
import { base44 } from "@/api/base44Client";
import { useNavigate } from "react-router-dom";
import { createPageUrl } from "../utils";
import { CheckCircle2, XCircle, Loader2, Mail, Clock } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";

export default function AcceptInvite() {
  const [status, setStatus] = useState("loading");
  const [message, setMessage] = useState("");
  const [inviteData, setInviteData] = useState(null);
  const navigate = useNavigate();

  useEffect(() => {
    processInvite();
  }, []);

  const processInvite = async () => {
    const urlParams = new URLSearchParams(window.location.hash.split('?')[1] || '');
    const token = urlParams.get("token");

    console.log("AcceptInvite: Token from URL:", token);

    if (!token) {
      setStatus("error");
      setMessage("Invalid invitation link. No token provided.");
      return;
    }

    // Check if user just signed up with pending invite
    const pendingInviteData = sessionStorage.getItem("pendingInvite");
    if (pendingInviteData) {
      try {
        const inviteData = JSON.parse(pendingInviteData);
        sessionStorage.removeItem("pendingInvite");
        
        // Complete the invite acceptance after signup
        const completeResponse = await base44.functions.invoke("completeInviteSignup", {
          inviteId: inviteData.inviteId,
          artistId: inviteData.artistId,
          role: inviteData.role
        });

        if (completeResponse.data.success) {
          setStatus("success");
          setMessage(completeResponse.data.message);
          // Force full page reload to refresh user data
          await new Promise(resolve => setTimeout(resolve, 1000));
          window.location.href = window.location.origin + '/#' + createPageUrl("Dashboard");
          return;
        }
      } catch (error) {
        console.error("Error completing invite after signup:", error);
      }
    }

    try {
      console.log("AcceptInvite: Calling processInviteAcceptance with token");
      const response = await base44.functions.invoke("processInviteAcceptance", { token });
      console.log("AcceptInvite: Response received:", response.data);

      if (response.data.valid && response.data.requiresSignup) {
        setStatus("signup");
        setInviteData(response.data.inviteData);
        setMessage("Please sign up to accept this invitation.");
      } else if (response.data.valid && response.data.userExists) {
        setStatus("success");
        setMessage(response.data.message);
        // Force full page reload to refresh user data
        await new Promise(resolve => setTimeout(resolve, 1000));
        window.location.href = window.location.origin + '/#' + createPageUrl("Dashboard");
      } else if (response.data.requiresLogin) {
        setStatus("error");
        setMessage(`Please log in with the email ${response.data.invitedEmail} to accept this invitation.`);
      } else {
        setStatus("error");
        setMessage(response.data.error || "Unable to process invitation.");
      }
    } catch (error) {
      console.error("AcceptInvite: Error processing invite:", error);
      setStatus("error");
      setMessage(error.response?.data?.error || error.message || "Failed to process invitation. Please try again.");
    }
  };

  const handleSignup = () => {
    if (inviteData) {
      sessionStorage.setItem("pendingInvite", JSON.stringify(inviteData));
      // Redirect back to this page after signup to complete the process
      const currentUrl = window.location.href;
      base44.auth.redirectToLogin(currentUrl);
    } else {
      base44.auth.redirectToLogin();
    }
  };

  return (
    <div className="min-h-screen bg-zinc-950 flex items-center justify-center p-4">
      <Card className="w-full max-w-md bg-zinc-900 border-zinc-800">
        <CardHeader className="text-center">
          <div className="mx-auto mb-4">
            {status === "loading" && <Loader2 className="h-16 w-16 text-amber-500 animate-spin" />}
            {status === "success" && <CheckCircle2 className="h-16 w-16 text-green-500" />}
            {status === "error" && <XCircle className="h-16 w-16 text-red-500" />}
            {status === "signup" && <Mail className="h-16 w-16 text-amber-500" />}
          </div>
          <CardTitle className="text-2xl text-white">
            {status === "loading" && "Processing Invitation..."}
            {status === "success" && "Welcome to the Team!"}
            {status === "error" && "Invitation Error"}
            {status === "signup" && "Sign Up Required"}
          </CardTitle>
        </CardHeader>
        <CardContent className="text-center space-y-4">
          <p className="text-zinc-400">{message}</p>

          {status === "success" && (
            <div className="text-sm text-zinc-500">
              Redirecting to dashboard...
            </div>
          )}

          {status === "signup" && inviteData && (
            <div className="space-y-4">
              <div className="bg-zinc-800 p-4 rounded-lg text-left space-y-2">
                <p className="text-sm text-zinc-400">
                  <strong className="text-white">Email:</strong> {inviteData.email}
                </p>
                <p className="text-sm text-zinc-400">
                  <strong className="text-white">Role:</strong> {inviteData.role}
                </p>
              </div>
              <Button
                onClick={handleSignup}
                className="w-full bg-gradient-to-r from-amber-500 to-amber-600 hover:from-amber-600 hover:to-amber-700 text-black font-semibold"
              >
                Sign Up & Accept Invitation
              </Button>
            </div>
          )}

          {status === "error" && (
            <Button
              onClick={() => navigate(createPageUrl("Dashboard"))}
              variant="outline"
              className="border-zinc-700 text-zinc-400 hover:text-white"
            >
              Go to Dashboard
            </Button>
          )}
        </CardContent>
      </Card>
    </div>
  );
}