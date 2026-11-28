import { useState, useEffect } from "react";
import { motion } from "framer-motion";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { useToast } from "@/hooks/use-toast";
import { useNavigate } from "react-router-dom";
import { Search, MessageCircle, MapPin } from "lucide-react";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { AppShell } from "@/components/layout/AppShell";
import { getOrCreateConversation } from "@/services/messagingService";

interface Profile {
  id: string;
  full_name: string;
  role: string;
  location: string | null;
  bio: string | null;
  crop_types: string[];
  business_type: string | null;
}

const UserDirectory = () => {
  const [users, setUsers] = useState<Profile[]>([]);
  const [filteredUsers, setFilteredUsers] = useState<Profile[]>([]);
  const [searchTerm, setSearchTerm] = useState("");
  const [roleFilter, setRoleFilter] = useState<string>("all");
  const [locationFilter, setLocationFilter] = useState("");
  const [currentUserId, setCurrentUserId] = useState<string | null>(null);
  const { toast } = useToast();
  const navigate = useNavigate();

  useEffect(() => {
    loadDirectory();
  }, []);

  useEffect(() => {
    filterUsers();
  }, [searchTerm, roleFilter, locationFilter, users]);

  const loadDirectory = async () => {
    const {
      data: { user },
    } = await supabase.auth.getUser();
    const uid = user?.id || null;
    setCurrentUserId(uid);

    const { data, error } = await supabase.from("profiles").select("*").order("full_name");

    if (error) {
      toast({ title: "Error fetching users", variant: "destructive" });
    } else {
      const filtered = (data || []).filter((profile) => profile.id !== uid);
      setUsers(filtered);
    }
  };

  const filterUsers = () => {
    let filtered = users;

    if (searchTerm) {
      filtered = filtered.filter(
        (user) =>
          user.full_name.toLowerCase().includes(searchTerm.toLowerCase()) ||
          user.business_type?.toLowerCase().includes(searchTerm.toLowerCase()) ||
          user.crop_types?.some((crop) => crop.toLowerCase().includes(searchTerm.toLowerCase()))
      );
    }

    if (roleFilter !== "all") {
      filtered = filtered.filter((user) => user.role === roleFilter);
    }

    if (locationFilter) {
      filtered = filtered.filter((user) =>
        user.location?.toLowerCase().includes(locationFilter.toLowerCase())
      );
    }

    setFilteredUsers(filtered);
  };

  const startConversation = async (userId: string) => {
    try {
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!user) return;

      const conversationId = await getOrCreateConversation(user, userId);
      navigate(`/messages?conversation=${conversationId}`);
    } catch (error: unknown) {
      const message = error instanceof Error ? error.message : "Could not start conversation.";
      toast({ title: "Error starting conversation", description: message, variant: "destructive" });
    }
  };

  return (
    <AppShell
      title="User Directory"
      subtitle="Connect directly with farmers, wholesale buyers, and community members across regions."
    >
      <div className="space-y-6">
        {/* Filter Toolbar */}
        <section className="bg-card border border-border rounded-xl p-4 sm:p-5">
          <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
            <div className="md:col-span-6 relative">
              <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input
                placeholder="Search by name, crop type, or business..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="pl-10 h-10"
              />
            </div>

            <div className="md:col-span-3">
              <Select value={roleFilter} onValueChange={setRoleFilter}>
                <SelectTrigger className="h-10">
                  <SelectValue placeholder="Filter by role" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Roles</SelectItem>
                  <SelectItem value="farmer">Farmer</SelectItem>
                  <SelectItem value="user">Consumer</SelectItem>
                  <SelectItem value="wholesaler">Wholesaler</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="md:col-span-3 relative">
              <MapPin className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input
                placeholder="Filter by location"
                value={locationFilter}
                onChange={(e) => setLocationFilter(e.target.value)}
                className="pl-10 h-10"
              />
            </div>
          </div>
        </section>

        {/* Directory Grid */}
        {filteredUsers.length === 0 ? (
          <div className="bg-card border border-border rounded-xl py-16 px-6 text-center space-y-2">
            <Search className="h-8 w-8 mx-auto text-muted-foreground" />
            <h3 className="text-base font-semibold text-foreground">No members found</h3>
            <p className="text-sm text-muted-foreground">
              Try broadening your search term, role filter, or location query.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {filteredUsers.map((user, index) => (
              <motion.article
                key={user.id}
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.22, delay: Math.min(index * 0.03, 0.2), ease: [0.16, 1, 0.3, 1] }}
                className="interactive-card p-6 flex flex-col justify-between gap-5"
              >
                <div className="space-y-3">
                  <div className="flex items-start gap-3.5">
                    <Avatar
                      className="h-12 w-12 cursor-pointer shrink-0"
                      onClick={() => navigate(`/profile/${user.id}`)}
                    >
                      <AvatarFallback className="bg-primary text-primary-foreground font-semibold">
                        {user.full_name?.[0] || "U"}
                      </AvatarFallback>
                    </Avatar>
                    <div className="min-w-0">
                      <h3
                        className="font-semibold text-foreground cursor-pointer hover:text-primary transition-colors truncate"
                        onClick={() => navigate(`/profile/${user.id}`)}
                      >
                        {user.full_name}
                      </h3>
                      <div className="flex flex-wrap items-center gap-1.5 text-xs text-muted-foreground mt-0.5">
                        <span className="capitalize font-medium text-primary">{user.role}</span>
                        {user.location && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="truncate">{user.location}</span>
                          </>
                        )}
                      </div>
                    </div>
                  </div>

                  {user.business_type && (
                    <p className="text-xs font-medium text-foreground/80">{user.business_type}</p>
                  )}

                  {user.bio && (
                    <p className="text-sm text-muted-foreground line-clamp-2 leading-relaxed">
                      {user.bio}
                    </p>
                  )}

                  {user.crop_types && user.crop_types.length > 0 && (
                    <p className="text-xs text-muted-foreground">
                      <span className="font-medium text-foreground">Crops: </span>
                      {user.crop_types.slice(0, 4).join(" · ")}
                      {user.crop_types.length > 4 && ` · +${user.crop_types.length - 4} more`}
                    </p>
                  )}
                </div>

                <div className="flex gap-2.5 pt-3 border-t border-border/70">
                  <Button
                    size="sm"
                    onClick={() => navigate(`/profile/${user.id}`)}
                    variant="outline"
                    className="flex-1"
                  >
                    View Profile
                  </Button>
                  <Button
                    size="sm"
                    onClick={() => startConversation(user.id)}
                    className="flex-1 btn-lift"
                  >
                    <MessageCircle className="mr-1.5 h-3.5 w-3.5" />
                    Message
                  </Button>
                </div>
              </motion.article>
            ))}
          </div>
        )}
      </div>
    </AppShell>
  );
};

export default UserDirectory;