import { useLocation, useNavigate } from "react-router-dom";
import { useEffect } from "react";
import { ArrowLeft } from "lucide-react";
import { Button } from "@/components/ui/button";
import { BrandMark } from "@/components/layout/BrandMark";

const NotFound = () => {
  const location = useLocation();
  const navigate = useNavigate();

  useEffect(() => {
    console.error("404 Error: User attempted to access non-existent route:", location.pathname);
  }, [location.pathname]);

  return (
    <div className="min-h-screen bg-botanical-canvas flex flex-col items-center justify-center px-6 text-center">
      <div className="max-w-md space-y-5">
        <BrandMark className="mx-auto" />
        <p className="font-mono text-6xl font-bold text-primary tabular-data">404</p>
        <h1 className="text-2xl font-bold text-foreground">Page not found</h1>
        <p className="text-sm text-muted-foreground leading-relaxed">
          The page you are looking for does not exist or may have moved.
        </p>
        <div className="pt-2">
          <Button onClick={() => navigate("/")} className="btn-lift">
            <ArrowLeft className="mr-2 h-4 w-4" />
            Return to Home
          </Button>
        </div>
      </div>
    </div>
  );
};

export default NotFound;
