import { useState, useEffect } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { useToast } from "@/hooks/use-toast";
import { MessageCircle, Edit, Save, X, Plus } from "lucide-react";
import { AppShell } from "@/components/layout/AppShell";
import { getOrCreateConversation } from "@/services/messagingService";

interface ProfileData {
  id: string;
  full_name: string;
  role: string;
  location: string | null;
  phone: string | null;
  bio: string | null;
  crop_types: string[];
  business_type: string | null;
}

const Profile = () => {
  const { userId } = useParams();
  const navigate = useNavigate();
  const { toast } = useToast();
  const [profile, setProfile] = useState<ProfileData | null>(null);
  const [isEditing, setIsEditing] = useState(false);
  const [isOwnProfile, setIsOwnProfile] = useState(false);
  const [editedProfile, setEditedProfile] = useState<Partial<ProfileData>>({});
  const [cropInput, setCropInput] = useState("");

  useEffect(() => {
    fetchProfile();
    checkIfOwnProfile();
  }, [userId]);

  const checkIfOwnProfile = async () => {
    const {
      data: { user },
    } = await supabase.auth.getUser();
    setIsOwnProfile(user?.id === userId);
  };

  const fetchProfile = async () => {
    const { data, error } = await supabase
      .from("profiles")
      .select("*")
      .eq("id", userId)
      .single();

    if (error) {
      toast({ title: "Error loading profile", variant: "destructive" });
    } else {
      setProfile(data);
      setEditedProfile(data);
    }
  };

  const saveProfile = async () => {
    const updateData: any = { ...editedProfile };
    delete updateData.id;
    delete updateData.role;
    delete updateData.created_at;
    delete updateData.updated_at;

    const { error } = await supabase.from("profiles").update(updateData).eq("id", userId);

    if (error) {
      toast({ title: "Error updating profile", variant: "destructive" });
    } else {
      toast({ title: "Profile updated" });
      setIsEditing(false);
      fetchProfile();
    }
  };

  const addCropType = () => {
    if (cropInput.trim()) {
      const newCrops = [...(editedProfile.crop_types || []), cropInput.trim()];
      setEditedProfile({ ...editedProfile, crop_types: newCrops });
      setCropInput("");
    }
  };

  const removeCropType = (index: number) => {
    const newCrops = (editedProfile.crop_types || []).filter((_, i) => i !== index);
    setEditedProfile({ ...editedProfile, crop_types: newCrops });
  };

  const startConversation = async () => {
    try {
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!user || !userId) return;

      const conversationId = await getOrCreateConversation(user, userId);
      navigate(`/messages?conversation=${conversationId}`);
    } catch (error: unknown) {
      const message = error instanceof Error ? error.message : "Could not start conversation.";
      toast({ title: "Error starting conversation", description: message, variant: "destructive" });
    }
  };

  if (!profile) {
    return (
      <AppShell title="Profile">
        <div className="max-w-3xl h-72 rounded-xl bg-muted animate-pulse" />
      </AppShell>
    );
  }

  return (
    <AppShell title="Profile">
      <div className="max-w-3xl">
        <section className="bg-card border border-border rounded-xl overflow-hidden">
          {/* Header Strip */}
          <div className="p-6 sm:p-8 border-b border-border flex flex-col sm:flex-row sm:items-center justify-between gap-5">
            <div className="flex items-center gap-4">
              <Avatar className="h-16 w-16 shrink-0">
                <AvatarFallback className="bg-primary text-primary-foreground text-xl font-bold">
                  {profile.full_name?.[0] || "U"}
                </AvatarFallback>
              </Avatar>
              <div>
                <h1 className="text-2xl font-bold text-foreground">{profile.full_name}</h1>
                <div className="flex flex-wrap items-center gap-2 text-sm text-muted-foreground mt-1">
                  <span className="capitalize font-medium text-primary">{profile.role}</span>
                  {profile.location && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span>{profile.location}</span>
                    </>
                  )}
                </div>
              </div>
            </div>

            <div className="flex items-center gap-2.5 shrink-0">
              {!isOwnProfile && (
                <Button onClick={startConversation} className="btn-lift">
                  <MessageCircle className="mr-2 h-4 w-4" />
                  Message
                </Button>
              )}
              {isOwnProfile &&
                (!isEditing ? (
                  <Button onClick={() => setIsEditing(true)} variant="outline">
                    <Edit className="mr-2 h-4 w-4" />
                    Edit Profile
                  </Button>
                ) : (
                  <>
                    <Button onClick={saveProfile} className="btn-lift">
                      <Save className="mr-2 h-4 w-4" />
                      Save
                    </Button>
                    <Button onClick={() => setIsEditing(false)} variant="outline">
                      <X className="mr-2 h-4 w-4" />
                      Cancel
                    </Button>
                  </>
                ))}
            </div>
          </div>

          {/* Profile Body */}
          <div className="p-6 sm:p-8 space-y-6">
            {isEditing ? (
              <div className="space-y-5">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label htmlFor="prof-name">Full Name</Label>
                    <Input
                      id="prof-name"
                      value={editedProfile.full_name || ""}
                      onChange={(e) =>
                        setEditedProfile({ ...editedProfile, full_name: e.target.value })
                      }
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="prof-location">Location</Label>
                    <Input
                      id="prof-location"
                      value={editedProfile.location || ""}
                      onChange={(e) =>
                        setEditedProfile({ ...editedProfile, location: e.target.value })
                      }
                      placeholder="District, State"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label htmlFor="prof-phone">Phone</Label>
                    <Input
                      id="prof-phone"
                      value={editedProfile.phone || ""}
                      onChange={(e) =>
                        setEditedProfile({ ...editedProfile, phone: e.target.value })
                      }
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="prof-business">Business Focus</Label>
                    <Input
                      id="prof-business"
                      value={editedProfile.business_type || ""}
                      onChange={(e) =>
                        setEditedProfile({ ...editedProfile, business_type: e.target.value })
                      }
                      placeholder="e.g., Organic Farming, Wholesale Distributor"
                    />
                  </div>
                </div>

                <div className="space-y-2">
                  <Label htmlFor="prof-bio">Bio</Label>
                  <Textarea
                    id="prof-bio"
                    value={editedProfile.bio || ""}
                    onChange={(e) => setEditedProfile({ ...editedProfile, bio: e.target.value })}
                    className="min-h-[100px]"
                  />
                </div>

                <div className="space-y-2.5">
                  <Label htmlFor="prof-crops">Crop Types</Label>
                  <div className="flex gap-2">
                    <Input
                      id="prof-crops"
                      value={cropInput}
                      onChange={(e) => setCropInput(e.target.value)}
                      placeholder="Add a crop (e.g., Wheat, Tomato)"
                      onKeyDown={(e) => {
                        if (e.key === "Enter") {
                          e.preventDefault();
                          addCropType();
                        }
                      }}
                    />
                    <Button type="button" onClick={addCropType} variant="outline" className="shrink-0">
                      <Plus className="h-4 w-4 mr-1" />
                      Add
                    </Button>
                  </div>

                  {editedProfile.crop_types && editedProfile.crop_types.length > 0 && (
                    <div className="flex flex-wrap gap-2 pt-1">
                      {editedProfile.crop_types.map((crop, index) => (
                        <button
                          key={`${crop}-${index}`}
                          type="button"
                          onClick={() => removeCropType(index)}
                          className="inline-flex items-center gap-1.5 px-3 py-1 rounded-md border border-border bg-muted/60 text-xs font-medium text-foreground hover:border-destructive/40 hover:text-destructive transition-colors"
                        >
                          <span>{crop}</span>
                          <X className="h-3 w-3" />
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
                <div>
                  <p className="text-xs font-medium text-muted-foreground">Location</p>
                  <p className="text-sm text-foreground mt-1">
                    {profile.location || "Not provided"}
                  </p>
                </div>

                <div>
                  <p className="text-xs font-medium text-muted-foreground">Phone</p>
                  <p className="text-sm font-mono tabular-data text-foreground mt-1">
                    {profile.phone || "Not provided"}
                  </p>
                </div>

                <div>
                  <p className="text-xs font-medium text-muted-foreground">Business Focus</p>
                  <p className="text-sm text-foreground mt-1">
                    {profile.business_type || "Not specified"}
                  </p>
                </div>

                <div>
                  <p className="text-xs font-medium text-muted-foreground">Crops</p>
                  <p className="text-sm text-foreground mt-1">
                    {profile.crop_types && profile.crop_types.length > 0
                      ? profile.crop_types.join(" · ")
                      : "No crops listed"}
                  </p>
                </div>

                {profile.bio && (
                  <div className="sm:col-span-2 pt-4 border-t border-border">
                    <p className="text-xs font-medium text-muted-foreground">About</p>
                    <p className="text-sm text-foreground/90 whitespace-pre-wrap leading-relaxed mt-1.5">
                      {profile.bio}
                    </p>
                  </div>
                )}
              </div>
            )}
          </div>
        </section>
      </div>
    </AppShell>
  );
};

export default Profile;