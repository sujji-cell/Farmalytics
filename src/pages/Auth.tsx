import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { motion } from "framer-motion";
import { supabase, isSupabaseConfigured } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useToast } from "@/hooks/use-toast";
import { Leaf, User as UserIcon, Building2, ArrowLeft, Loader2 } from "lucide-react";
import { BrandMark } from "@/components/layout/BrandMark";

import heroImg from "@/assets/images/hero_indian_agriculture_1795814334201.jpg";

const HERO_IMG = heroImg;

type UserRole = "farmer" | "user" | "wholesaler";

const Auth = () => {
  const [isLoading, setIsLoading] = useState(false);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [fullName, setFullName] = useState("");
  const [selectedRole, setSelectedRole] = useState<UserRole>("farmer");
  const { toast } = useToast();
  const navigate = useNavigate();

  const roles: Array<{
    value: UserRole;
    label: string;
    icon: typeof Leaf;
    description: string;
  }> = [
    { value: "farmer", label: "Farmer", icon: Leaf, description: "Grow & sell crops" },
    { value: "user", label: "Consumer", icon: UserIcon, description: "Buy fresh produce" },
    { value: "wholesaler", label: "Wholesaler", icon: Building2, description: "Source in bulk" },
  ];

  const handleSignUp = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isSupabaseConfigured) {
      toast({
        variant: "destructive",
        title: "Supabase API not configured",
        description: "Add VITE_SUPABASE_URL and VITE_SUPABASE_PUBLISHABLE_KEY in .env or Settings > Secrets.",
      });
      return;
    }
    setIsLoading(true);

    try {
      const { data, error } = await supabase.auth.signUp({
        email,
        password,
        options: {
          data: {
            full_name: fullName,
            role: selectedRole,
          },
        },
      });

      if (error) throw error;

      if (data.session) {
        toast({
          title: "Welcome to Farmlytics!",
          description: "Your account has been created successfully.",
        });
        navigate("/dashboard");
      } else {
        toast({
          title: "Account created — confirm your email",
          description: "Check your inbox for the verification link, then sign in.",
        });
      }
    } catch (error: any) {
      toast({
        variant: "destructive",
        title: "Sign up failed",
        description: error.message,
      });
    } finally {
      setIsLoading(false);
    }
  };

  const handleSignIn = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isSupabaseConfigured) {
      toast({
        variant: "destructive",
        title: "Supabase API not configured",
        description: "Add VITE_SUPABASE_URL and VITE_SUPABASE_PUBLISHABLE_KEY in .env or Settings > Secrets.",
      });
      return;
    }
    setIsLoading(true);

    try {
      const { error } = await supabase.auth.signInWithPassword({
        email,
        password,
      });

      if (error) throw error;

      navigate("/dashboard");
    } catch (error: any) {
      toast({
        variant: "destructive",
        title: "Sign in failed",
        description: error.message,
      });
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="min-h-screen grid grid-cols-1 lg:grid-cols-2 bg-botanical-canvas">
      {/* Left Editorial Photography Column */}
      <div className="hidden lg:flex relative flex-col justify-between p-12 overflow-hidden bg-[#0B1E14]">
        <img
          src={HERO_IMG}
          alt="Terraced Indian agricultural landscape at sunrise"
          referrerPolicy="no-referrer"
          className="absolute inset-0 h-full w-full object-cover"
        />
        <div className="absolute inset-0 bg-hero-scrim" />

        <div className="relative z-10">
          <Link to="/" className="inline-flex focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400 rounded-md">
            <BrandMark inverted />
          </Link>
        </div>

        <div className="relative z-10 max-w-lg space-y-5 text-white">
          <h1 className="text-4xl font-bold leading-tight">
            Direct market access and precision crop intelligence.
          </h1>
          <p className="text-base text-emerald-100/85 leading-relaxed">
            Sign in to access AI plant diagnostics, multilingual Saathi AI agronomy advice, live marketplace listings, and direct buyer messaging.
          </p>
          <div className="grid grid-cols-3 gap-4 pt-4 border-t border-white/15 text-xs text-emerald-100/80">
            <div>
              <p className="font-semibold text-white">AI Diagnostics</p>
              <p className="mt-0.5">Leaf & pest analysis</p>
            </div>
            <div>
              <p className="font-semibold text-white">Direct Trade</p>
              <p className="mt-0.5">Zero middlemen</p>
            </div>
            <div>
              <p className="font-semibold text-white">Farmlytics ID</p>
              <p className="mt-0.5">ULPIN-linked record</p>
            </div>
          </div>
        </div>
      </div>

      {/* Right Authentication Form Column */}
      <div className="flex flex-col justify-center items-center p-6 sm:p-10">
        <div className="w-full max-w-md space-y-6">
          <div className="flex items-center justify-between">
            <Link
              to="/"
              className="inline-flex items-center gap-1.5 text-sm font-medium text-muted-foreground hover:text-foreground transition-colors"
            >
              <ArrowLeft className="h-4 w-4" />
              Back to Home
            </Link>
            <div className="lg:hidden">
              <BrandMark />
            </div>
          </div>

          <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.3, ease: [0.16, 1, 0.3, 1] }}
          >
            <Card className="border-border shadow-sm">
              <CardHeader className="space-y-1.5 pb-4">
                <CardTitle className="text-2xl font-bold text-foreground">
                  Welcome to Farmlytics
                </CardTitle>
                <CardDescription>
                  Sign in to your workspace or register a new account.
                </CardDescription>
              </CardHeader>
              <CardContent>
                <Tabs defaultValue="signin" className="space-y-5">
                  <TabsList className="grid w-full grid-cols-2 bg-muted p-1">
                    <TabsTrigger value="signin" className="transition-all">
                      Sign In
                    </TabsTrigger>
                    <TabsTrigger value="signup" className="transition-all">
                      Create Account
                    </TabsTrigger>
                  </TabsList>

                  <TabsContent value="signin">
                    <form onSubmit={handleSignIn} className="space-y-4">
                      <div className="space-y-2">
                        <Label htmlFor="signin-email">Email Address</Label>
                        <Input
                          id="signin-email"
                          type="email"
                          placeholder="farmer@example.com"
                          value={email}
                          onChange={(e) => setEmail(e.target.value)}
                          required
                          className="h-11"
                        />
                      </div>
                      <div className="space-y-2">
                        <Label htmlFor="signin-password">Password</Label>
                        <Input
                          id="signin-password"
                          type="password"
                          placeholder="Enter your password"
                          value={password}
                          onChange={(e) => setPassword(e.target.value)}
                          required
                          className="h-11"
                        />
                      </div>
                      <Button type="submit" className="w-full h-11 btn-lift font-semibold" disabled={isLoading}>
                        {isLoading ? (
                          <>
                            <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                            Signing in...
                          </>
                        ) : (
                          "Sign In"
                        )}
                      </Button>
                    </form>
                  </TabsContent>

                  <TabsContent value="signup">
                    <form onSubmit={handleSignUp} className="space-y-4">
                      <div className="space-y-2">
                        <Label htmlFor="signup-name">Full Name</Label>
                        <Input
                          id="signup-name"
                          type="text"
                          placeholder="Ramesh Kumar"
                          value={fullName}
                          onChange={(e) => setFullName(e.target.value)}
                          required
                          className="h-11"
                        />
                      </div>
                      <div className="space-y-2">
                        <Label htmlFor="signup-email">Email Address</Label>
                        <Input
                          id="signup-email"
                          type="email"
                          placeholder="farmer@example.com"
                          value={email}
                          onChange={(e) => setEmail(e.target.value)}
                          required
                          className="h-11"
                        />
                      </div>
                      <div className="space-y-2">
                        <Label htmlFor="signup-password">Password</Label>
                        <Input
                          id="signup-password"
                          type="password"
                          placeholder="Minimum 6 characters"
                          value={password}
                          onChange={(e) => setPassword(e.target.value)}
                          required
                          minLength={6}
                          className="h-11"
                        />
                      </div>

                      <div className="space-y-2">
                        <Label>Select Your Role</Label>
                        <div className="grid grid-cols-3 gap-2.5">
                          {roles.map((role) => {
                            const Icon = role.icon;
                            const active = selectedRole === role.value;
                            return (
                              <button
                                key={role.value}
                                type="button"
                                onClick={() => setSelectedRole(role.value)}
                                className={`p-3 rounded-lg border text-center transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary ${
                                  active
                                    ? "border-primary bg-primary/[0.07] text-foreground shadow-sm"
                                    : "border-border bg-card text-muted-foreground hover:border-primary/40 hover:text-foreground"
                                }`}
                              >
                                <Icon
                                  className={`w-5 h-5 mx-auto mb-1.5 ${
                                    active ? "text-primary" : "text-muted-foreground"
                                  }`}
                                />
                                <div className="text-xs font-semibold">{role.label}</div>
                                <div className="text-[11px] text-muted-foreground mt-0.5 leading-tight">
                                  {role.description}
                                </div>
                              </button>
                            );
                          })}
                        </div>
                      </div>

                      <Button type="submit" className="w-full h-11 btn-lift font-semibold" disabled={isLoading}>
                        {isLoading ? (
                          <>
                            <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                            Creating account...
                          </>
                        ) : (
                          "Create Account"
                        )}
                      </Button>
                    </form>
                  </TabsContent>
                </Tabs>
              </CardContent>
            </Card>
          </motion.div>
        </div>
      </div>
    </div>
  );
};

export default Auth;
