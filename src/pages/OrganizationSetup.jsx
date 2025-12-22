import React, { useState, useEffect } from "react";
import { base44 } from "@/api/base44Client";
import { useNavigate } from "react-router-dom";
import { createPageUrl } from "@/utils";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Building2, Key, Loader2 } from "lucide-react";
import { toast } from "sonner";

export default function OrganizationSetup() {
    const [activeTab, setActiveTab] = useState("create");
    const [organizationName, setOrganizationName] = useState("");
    const [inviteToken, setInviteToken] = useState("");
    const [isLoading, setIsLoading] = useState(false);
    const [checkingMembership, setCheckingMembership] = useState(true);
    const navigate = useNavigate();

    useEffect(() => {
        checkExistingMembership();
        
        // Check if there's a token in URL
        const params = new URLSearchParams(window.location.search);
        const token = params.get('token');
        if (token) {
            setInviteToken(token);
            setActiveTab("join");
        }
    }, []);

    const checkExistingMembership = async () => {
        try {
            const user = await base44.auth.me();
            const memberships = await base44.entities.OrganizationMembership.filter({
                user_id: user.id,
                status: "active"
            });

            if (memberships.length > 0) {
                // User already has an organization, redirect to dashboard
                navigate(createPageUrl("Dashboard"));
            }
        } catch (error) {
            console.error("Error checking membership:", error);
        } finally {
            setCheckingMembership(false);
        }
    };

    const handleCreateOrganization = async (e) => {
        e.preventDefault();
        
        if (!organizationName.trim()) {
            toast.error("Please enter an organization name");
            return;
        }

        setIsLoading(true);
        try {
            const response = await base44.functions.invoke('createOrganizationAndOwner', {
                organization_name: organizationName
            });

            if (response.data.success) {
                toast.success(`${organizationName} created successfully!`);
                navigate(createPageUrl("Dashboard"));
            } else {
                toast.error(response.data.error || "Failed to create organization");
            }
        } catch (error) {
            console.error("Error creating organization:", error);
            toast.error("Failed to create organization");
        } finally {
            setIsLoading(false);
        }
    };

    const handleJoinOrganization = async (e) => {
        e.preventDefault();
        
        if (!inviteToken.trim()) {
            toast.error("Please enter an invite code");
            return;
        }

        setIsLoading(true);
        try {
            const response = await base44.functions.invoke('acceptOrganizationInvite', {
                token: inviteToken.trim()
            });

            if (response.data.success) {
                toast.success(`Joined ${response.data.organization.name} successfully!`);
                navigate(createPageUrl("Dashboard"));
            } else {
                toast.error(response.data.error || "Failed to join organization");
            }
        } catch (error) {
            console.error("Error joining organization:", error);
            toast.error("Invalid or expired invite code");
        } finally {
            setIsLoading(false);
        }
    };

    if (checkingMembership) {
        return (
            <div className="min-h-screen bg-zinc-950 flex items-center justify-center">
                <Loader2 className="h-8 w-8 animate-spin text-[#D4AF37]" />
            </div>
        );
    }

    return (
        <div className="min-h-screen bg-zinc-950 flex items-center justify-center p-4">
            <Card className="w-full max-w-md bg-zinc-900 border-zinc-800">
                <CardHeader className="text-center">
                    <div className="mx-auto mb-4 w-16 h-16 rounded-2xl bg-zinc-800 flex items-center justify-center border border-zinc-700">
                        <span className="text-[#E5C5A0] font-light text-2xl tracking-wider" style={{fontFamily: 'serif'}}>LR</span>
                    </div>
                    <CardTitle className="text-2xl text-white">Welcome to Lerone Records</CardTitle>
                    <CardDescription className="text-zinc-400">
                        Create your organization or join an existing one
                    </CardDescription>
                </CardHeader>
                <CardContent>
                    <Tabs value={activeTab} onValueChange={setActiveTab}>
                        <TabsList className="grid w-full grid-cols-2 bg-zinc-800">
                            <TabsTrigger value="create" className="data-[state=active]:bg-zinc-700">
                                Create
                            </TabsTrigger>
                            <TabsTrigger value="join" className="data-[state=active]:bg-zinc-700">
                                Join
                            </TabsTrigger>
                        </TabsList>

                        <TabsContent value="create">
                            <form onSubmit={handleCreateOrganization} className="space-y-4">
                                <div className="space-y-2">
                                    <Label htmlFor="orgName" className="text-white">
                                        Organization Name
                                    </Label>
                                    <div className="relative">
                                        <Building2 className="absolute left-3 top-3 h-4 w-4 text-zinc-500" />
                                        <Input
                                            id="orgName"
                                            placeholder="My Record Label"
                                            value={organizationName}
                                            onChange={(e) => setOrganizationName(e.target.value)}
                                            className="pl-10 bg-zinc-800 border-zinc-700 text-white"
                                            disabled={isLoading}
                                        />
                                    </div>
                                </div>
                                <Button
                                    type="submit"
                                    className="w-full bg-[#D4AF37] hover:bg-[#C9A66C] text-black"
                                    disabled={isLoading}
                                >
                                    {isLoading ? (
                                        <>
                                            <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                                            Creating...
                                        </>
                                    ) : (
                                        "Create Organization"
                                    )}
                                </Button>
                                <p className="text-xs text-zinc-500 text-center">
                                    You will be set as the owner with full permissions
                                </p>
                            </form>
                        </TabsContent>

                        <TabsContent value="join">
                            <form onSubmit={handleJoinOrganization} className="space-y-4">
                                <div className="space-y-2">
                                    <Label htmlFor="inviteCode" className="text-white">
                                        Invite Code
                                    </Label>
                                    <div className="relative">
                                        <Key className="absolute left-3 top-3 h-4 w-4 text-zinc-500" />
                                        <Input
                                            id="inviteCode"
                                            placeholder="Enter your invite code"
                                            value={inviteToken}
                                            onChange={(e) => setInviteToken(e.target.value)}
                                            className="pl-10 bg-zinc-800 border-zinc-700 text-white"
                                            disabled={isLoading}
                                        />
                                    </div>
                                </div>
                                <Button
                                    type="submit"
                                    className="w-full bg-[#D4AF37] hover:bg-[#C9A66C] text-black"
                                    disabled={isLoading}
                                >
                                    {isLoading ? (
                                        <>
                                            <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                                            Joining...
                                        </>
                                    ) : (
                                        "Join Organization"
                                    )}
                                </Button>
                                <p className="text-xs text-zinc-500 text-center">
                                    Get your invite code from an organization owner or admin
                                </p>
                            </form>
                        </TabsContent>
                    </Tabs>
                </CardContent>
            </Card>
        </div>
    );
}