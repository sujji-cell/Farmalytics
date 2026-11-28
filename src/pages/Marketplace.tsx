import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { motion } from "framer-motion";
import { supabase } from "@/integrations/supabase/client";
import { uploadProductImage } from "@/services/storageService";
import { getOrCreateConversation, sendConversationMessage } from "@/services/messagingService";
import { useNotifications } from "@/contexts/NotificationContext";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useToast } from "@/hooks/use-toast";
import { Search, ShoppingBag, Sprout, Camera, Loader2, MessageCircle } from "lucide-react";
import { AddProductDialog } from "@/components/marketplace/AddProductDialog";
import { AppShell } from "@/components/layout/AppShell";

interface Product {
  id: string;
  seller_id: string;
  name: string;
  description: string | null;
  category: string;
  price: number;
  quantity: number;
  unit: string;
  image_url: string | null;
}

const Marketplace = () => {
  const [products, setProducts] = useState<Product[]>([]);
  const [currentUserId, setCurrentUserId] = useState<string | null>(null);
  const [uploadingProductId, setUploadingProductId] = useState<string | null>(null);
  const [inquiringProductId, setInquiringProductId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState("");
  const [activeCategory, setActiveCategory] = useState("all");
  const activeUploadProductRef = useRef<string | null>(null);
  const cardFileInputRef = useRef<HTMLInputElement | null>(null);
  const { toast } = useToast();
  const navigate = useNavigate();
  const { emitMessageSent, currentUserName } = useNotifications();

  const fetchProducts = useCallback(async () => {
    try {
      const [{ data, error }, { data: authData }] = await Promise.all([
        supabase
          .from("products")
          .select("*")
          .eq("status", "available")
          .order("created_at", { ascending: false }),
        supabase.auth.getUser(),
      ]);

      if (error) throw error;
      setProducts(data || []);
      setCurrentUserId(authData.user?.id ?? null);
    } catch (error: unknown) {
      const message = error instanceof Error ? error.message : "Could not load products.";
      toast({
        variant: "destructive",
        title: "Error loading products",
        description: message,
      });
    } finally {
      setLoading(false);
    }
  }, [toast]);

  useEffect(() => {
    fetchProducts();
  }, [fetchProducts]);

  const triggerCardPhotoUpload = (productId: string) => {
    activeUploadProductRef.current = productId;
    cardFileInputRef.current?.click();
  };

  const handleCardPhotoSelected = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    const productId = activeUploadProductRef.current;
    e.target.value = "";

    if (!file || !productId || !currentUserId) return;

    setUploadingProductId(productId);
    try {
      const publicUrl = await uploadProductImage(file, currentUserId);
      const { error } = await supabase
        .from("products")
        .update({ image_url: publicUrl })
        .eq("id", productId)
        .eq("seller_id", currentUserId);

      if (error) throw error;

      setProducts((prev) =>
        prev.map((p) => (p.id === productId ? { ...p, image_url: publicUrl } : p))
      );

      toast({
        title: "Photo updated",
        description: "Your product picture is now live in the marketplace.",
      });
    } catch (error: unknown) {
      const message = error instanceof Error ? error.message : "Could not update photo.";
      toast({
        variant: "destructive",
        title: "Photo upload failed",
        description: message,
      });
    } finally {
      setUploadingProductId(null);
      activeUploadProductRef.current = null;
    }
  };

  const handleOrderInquiry = async (product: Product) => {
    setInquiringProductId(product.id);
    try {
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!user) {
        navigate("/auth");
        return;
      }

      const conversationId = await getOrCreateConversation(user, product.seller_id);
      const inquiryText = `Hi! I'm interested in your listing "${product.name}" (₹${Number(product.price).toFixed(2)}/${product.unit}, ${product.quantity} ${product.unit} available). Is it still available?`;
      const savedMsg = await sendConversationMessage(conversationId, user.id, inquiryText);

      emitMessageSent({
        recipientId: product.seller_id,
        conversationId,
        message: savedMsg,
        senderName: currentUserName || undefined,
      });

      toast({
        title: "Inquiry sent to seller",
        description: `Opening your live chat about ${product.name}.`,
      });
      navigate(`/messages?conversation=${conversationId}`);
    } catch (error: unknown) {
      const message = error instanceof Error ? error.message : "Could not start inquiry.";
      toast({
        variant: "destructive",
        title: "Inquiry failed",
        description: message,
      });
    } finally {
      setInquiringProductId(null);
    }
  };

  const categories = useMemo(() => {
    const unique = Array.from(new Set(products.map((p) => p.category.toLowerCase())));
    return ["all", ...unique];
  }, [products]);

  const filteredProducts = products.filter((product) => {
    const matchesSearch =
      product.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      product.category.toLowerCase().includes(searchQuery.toLowerCase());
    const matchesCategory =
      activeCategory === "all" || product.category.toLowerCase() === activeCategory;
    return matchesSearch && matchesCategory;
  });

  return (
    <AppShell
      title="Marketplace"
      subtitle="Browse fresh seasonal harvests listed directly by verified local growers."
      actions={<AddProductDialog onProductAdded={fetchProducts} />}
    >
      {/* Hidden input for updating photo on existing seller cards */}
      <input
        ref={cardFileInputRef}
        type="file"
        accept="image/*"
        onChange={handleCardPhotoSelected}
        className="hidden"
      />

      <div className="space-y-6">
        {/* Search & Interactive Category Filter Bar */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="relative w-full md:max-w-sm">
            <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 text-muted-foreground w-4 h-4" />
            <Input
              placeholder="Search produce or category..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="pl-10 h-10 bg-card"
            />
          </div>

          <div
            role="tablist"
            aria-label="Filter by product category"
            className="flex items-center gap-1 p-1 bg-muted/80 rounded-lg overflow-x-auto max-w-full"
          >
            {categories.map((cat) => {
              const isSelected = activeCategory === cat;
              return (
                <button
                  key={cat}
                  type="button"
                  role="tab"
                  aria-selected={isSelected}
                  onClick={() => setActiveCategory(cat)}
                  className={`px-3 py-1.5 text-xs font-medium rounded-md capitalize whitespace-nowrap shrink-0 transition-all duration-150 ${
                    isSelected
                      ? "bg-card text-foreground shadow-sm"
                      : "text-muted-foreground hover:text-foreground"
                  }`}
                >
                  {cat === "all" ? "All Produce" : cat}
                </button>
              );
            })}
          </div>
        </div>

        {/* Product Grid */}
        {loading ? (
          <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
            {[1, 2, 3, 4, 5, 6].map((i) => (
              <div key={i} className="h-80 rounded-xl bg-muted animate-pulse" />
            ))}
          </div>
        ) : filteredProducts.length === 0 ? (
          <div className="bg-card border border-border rounded-xl py-16 px-6 text-center space-y-3">
            <div className="h-12 w-12 rounded-xl bg-muted text-muted-foreground flex items-center justify-center mx-auto">
              <ShoppingBag className="w-5 h-5" />
            </div>
            <h3 className="text-lg font-semibold text-foreground">No produce listed yet</h3>
            <p className="text-sm text-muted-foreground max-w-md mx-auto">
              {searchQuery || activeCategory !== "all"
                ? "Try adjusting your search or category filter."
                : "Be the first to list fresh harvest produce using the Add Product button above."}
            </p>
          </div>
        ) : (
          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {filteredProducts.map((product, index) => {
              const isOwner = Boolean(currentUserId && product.seller_id === currentUserId);
              const isUploading = uploadingProductId === product.id;

              return (
                <motion.article
                  key={product.id}
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{
                    duration: 0.24,
                    delay: Math.min(index * 0.04, 0.25),
                    ease: [0.16, 1, 0.3, 1],
                  }}
                  className="group interactive-card overflow-hidden flex flex-col justify-between"
                >
                  <div>
                    <div className="relative h-48 overflow-hidden bg-muted border-b border-border">
                      {product.image_url ? (
                        <img
                          src={product.image_url}
                          alt={product.name}
                          referrerPolicy="no-referrer"
                          className="w-full h-full object-cover image-zoom"
                        />
                      ) : (
                        <div className="w-full h-full bg-gradient-to-br from-emerald-950/10 via-muted to-amber-500/10 flex flex-col items-center justify-center gap-2 text-muted-foreground">
                          <Sprout className="w-8 h-8 text-primary/60" />
                          <span className="text-xs font-medium capitalize">{product.category}</span>
                        </div>
                      )}

                      {isOwner && (
                        <button
                          type="button"
                          disabled={isUploading}
                          onClick={() => triggerCardPhotoUpload(product.id)}
                          className={`absolute bottom-3 right-3 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium shadow-sm border border-border bg-card/95 hover:bg-card text-foreground transition-all ${
                            product.image_url
                              ? "opacity-90 sm:opacity-0 sm:group-hover:opacity-100 focus:opacity-100"
                              : "opacity-100"
                          }`}
                        >
                          {isUploading ? (
                            <>
                              <Loader2 className="w-3.5 h-3.5 animate-spin text-primary" />
                              Uploading...
                            </>
                          ) : (
                            <>
                              <Camera className="w-3.5 h-3.5 text-primary" />
                              {product.image_url ? "Change Photo" : "Add Photo"}
                            </>
                          )}
                        </button>
                      )}
                    </div>

                    <div className="p-5 space-y-2.5">
                      <div className="flex items-center gap-2 text-xs text-muted-foreground">
                        <span className="capitalize font-medium text-primary">{product.category}</span>
                        <span aria-hidden="true">·</span>
                        <span className="tabular-data">
                          {product.quantity} {product.unit} available
                        </span>
                      </div>

                      <h3 className="text-lg font-bold text-foreground group-hover:text-primary transition-colors">
                        {product.name}
                      </h3>

                      {product.description && (
                        <p className="text-sm text-muted-foreground line-clamp-2 leading-relaxed">
                          {product.description}
                        </p>
                      )}
                    </div>
                  </div>

                  <div className="px-5 pb-5 pt-3 border-t border-border/70 flex items-center justify-between gap-4">
                    <div>
                      <p className="font-mono text-xl font-bold text-foreground tabular-data">
                        ₹{Number(product.price).toFixed(2)}
                      </p>
                      <p className="text-xs text-muted-foreground">per {product.unit}</p>
                    </div>

                    {isOwner ? (
                      <span className="text-xs font-medium text-muted-foreground px-3 py-1.5 rounded-md bg-muted/80">
                        Your Listing
                      </span>
                    ) : (
                      <Button
                        size="sm"
                        className="btn-lift whitespace-nowrap"
                        disabled={inquiringProductId === product.id}
                        onClick={() => handleOrderInquiry(product)}
                      >
                        {inquiringProductId === product.id ? (
                          <Loader2 className="w-3.5 h-3.5 mr-1.5 animate-spin" />
                        ) : (
                          <MessageCircle className="w-3.5 h-3.5 mr-1.5" />
                        )}
                        Order Inquiry
                      </Button>
                    )}
                  </div>
                </motion.article>
              );
            })}
          </div>
        )}
      </div>
    </AppShell>
  );
};

export default Marketplace;
