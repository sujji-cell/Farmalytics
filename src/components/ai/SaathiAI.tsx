import { useState, useRef, useEffect } from "react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { askSaathiAI, type ChatMessage } from "@/services/aiService";
import { useToast } from "@/hooks/use-toast";
import {
  Check,
  Copy,
  Loader2,
  MessageSquare,
  Mic,
  RotateCcw,
  Send,
  Sprout,
  X,
} from "lucide-react";
import { VoiceSaathiAI } from "./VoiceSaathiAI";
import { SaathiMessageContent } from "./SaathiMessageContent";

const INITIAL_MESSAGE: ChatMessage = {
  role: "assistant",
  content:
    "Namaste! I am **Saathi AI**, your agricultural assistant.\n\n### How I Can Help\n- **Crop & Soil Advice:** Sowing schedules, irrigation, and organic fertilizers.\n- **Pest & Disease Care:** Practical organic and chemical spray dosages.\n- **Schemes & Mandis:** PM-KISAN, PMFBY, KCC eligibility, and selling tips.\n\nAsk me anything in **English, Hindi, or Hinglish**.",
};

const QUICK_PROMPTS = [
  "Best Rabi crops for loamy soil",
  "PM-KISAN scheme eligibility & benefits",
  "Organic control for tomato leaf blight",
  "Drip irrigation tips for summer vegetables",
];

export const SaathiAI = () => {
  const [messages, setMessages] = useState<ChatMessage[]>([INITIAL_MESSAGE]);
  const [input, setInput] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [open, setOpen] = useState(false);
  const [voiceOpen, setVoiceOpen] = useState(false);
  const [copiedIndex, setCopiedIndex] = useState<number | null>(null);
  const messagesEndRef = useRef<HTMLDivElement | null>(null);
  const { toast } = useToast();

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, isLoading]);

  const sendMessage = async (text: string) => {
    const userMessage = text.trim();
    if (!userMessage || isLoading) return;

    setInput("");
    const historySnapshot = messages;
    setMessages((prev) => [...prev, { role: "user", content: userMessage }]);
    setIsLoading(true);

    try {
      const data = await askSaathiAI(userMessage, historySnapshot);
      setMessages((prev) => [...prev, { role: "assistant", content: data.response }]);
    } catch (error: unknown) {
      const message =
        error instanceof Error ? error.message : "Failed to get response from Saathi AI";
      toast({
        variant: "destructive",
        title: "Saathi AI unavailable",
        description: message,
      });
    } finally {
      setIsLoading(false);
    }
  };

  const handleCopyResponse = async (text: string, idx: number) => {
    try {
      await navigator.clipboard.writeText(text.replace(/\*\*/g, ""));
      setCopiedIndex(idx);
      window.setTimeout(() => setCopiedIndex(null), 1800);
    } catch {
      toast({ title: "Could not copy response", variant: "destructive" });
    }
  };

  const handleResetChat = () => {
    setMessages([INITIAL_MESSAGE]);
    setInput("");
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      sendMessage(input);
    }
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button
          variant="outline"
          size="sm"
          className="gap-2 border-primary/30 bg-card hover:bg-primary/10 hover:border-primary/50 text-foreground transition-all whitespace-nowrap shrink-0"
        >
          <MessageSquare className="w-4 h-4 text-primary" />
          <span>Saathi AI</span>
        </Button>
      </DialogTrigger>

      <DialogContent className="max-w-2xl w-[94vw] h-[640px] max-h-[86vh] flex flex-col p-0 overflow-hidden gap-0 border border-border bg-background shadow-2xl">
        <DialogHeader className="px-5 py-3.5 bg-evergreen-surface text-white border-b border-white/10 shrink-0 pr-12">
          <div className="flex items-center justify-between gap-3">
            <DialogTitle className="flex items-center gap-2.5 text-base font-display text-white">
              <span className="h-7 w-7 rounded-lg bg-emerald-500/20 border border-emerald-400/30 flex items-center justify-center shrink-0">
                <Sprout className="w-4 h-4 text-[#E3A42B]" />
              </span>
              <div className="text-left">
                <span className="block leading-none">Saathi AI</span>
                <span className="block text-[11px] font-sans font-normal text-emerald-200/80 mt-1">
                  Structured Agricultural Guidance · English &amp; Hindi
                </span>
              </div>
            </DialogTitle>

            {messages.length > 1 && (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={handleResetChat}
                className="h-8 px-2.5 text-xs text-emerald-100/80 hover:text-white hover:bg-white/10 whitespace-nowrap"
              >
                <RotateCcw className="w-3.5 h-3.5 mr-1.5" />
                New Chat
              </Button>
            )}
          </div>
        </DialogHeader>

        <div className="flex-1 flex flex-col min-h-0 bg-botanical-canvas">
          <div className="flex-1 overflow-y-auto px-4 sm:px-5 py-4 space-y-4">
            {messages.map((message, index) => {
              const isUser = message.role === "user";
              return (
                <div
                  key={index}
                  className={`flex animate-fade-up ${isUser ? "justify-end" : "justify-start"}`}
                >
                  {isUser ? (
                    <div className="max-w-[82%] rounded-2xl rounded-br-sm px-4 py-2.5 text-sm leading-relaxed bg-primary text-primary-foreground shadow-xs">
                      <p className="whitespace-pre-wrap">{message.content}</p>
                    </div>
                  ) : (
                    <div className="w-full max-w-[92%] rounded-xl border border-border bg-card px-4 sm:px-5 py-4 shadow-xs space-y-2.5">
                      <div className="flex items-center justify-between gap-2 pb-1.5 border-b border-border/60">
                        <span className="text-xs font-semibold text-primary inline-flex items-center gap-1.5">
                          <Sprout className="h-3.5 w-3.5" />
                          Saathi AI
                        </span>
                        {index > 0 && (
                          <button
                            type="button"
                            onClick={() => handleCopyResponse(message.content, index)}
                            className="inline-flex items-center gap-1 text-[11px] text-muted-foreground hover:text-foreground transition-colors"
                            aria-label="Copy answer"
                          >
                            {copiedIndex === index ? (
                              <>
                                <Check className="h-3 w-3 text-primary" />
                                Copied
                              </>
                            ) : (
                              <>
                                <Copy className="h-3 w-3" />
                                Copy
                              </>
                            )}
                          </button>
                        )}
                      </div>

                      <SaathiMessageContent content={message.content} />
                    </div>
                  )}
                </div>
              );
            })}

            {messages.length === 1 && !isLoading && (
              <div className="space-y-2 pt-1">
                <p className="text-xs font-medium text-muted-foreground px-0.5">
                  Try asking:
                </p>
                <div className="flex flex-wrap gap-2">
                  {QUICK_PROMPTS.map((prompt) => (
                    <button
                      key={prompt}
                      type="button"
                      onClick={() => sendMessage(prompt)}
                      className="text-xs px-3 py-2 rounded-lg border border-border bg-card text-foreground/85 hover:text-foreground hover:border-primary/50 hover:bg-primary/[0.06] transition-colors text-left"
                    >
                      {prompt}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {isLoading && (
              <div className="flex justify-start">
                <div className="bg-card border border-border rounded-xl px-4 py-3 flex items-center gap-2.5 text-sm text-muted-foreground">
                  <Loader2 className="w-4 h-4 animate-spin text-primary" />
                  <span>Saathi is organizing a structured answer...</span>
                </div>
              </div>
            )}

            <div ref={messagesEndRef} />
          </div>

          <div className="p-3.5 sm:p-4 border-t border-border bg-card flex gap-2 items-center shrink-0">
            <Input
              placeholder="Ask about crops, schemes, pests, or mandi advice..."
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={handleKeyDown}
              disabled={isLoading}
              className="h-10 bg-background"
            />
            <Button
              onClick={() => sendMessage(input)}
              disabled={isLoading || !input.trim()}
              className="h-10 px-4 btn-lift shrink-0"
              aria-label="Send message"
            >
              <Send className="w-4 h-4" />
            </Button>
            <Button
              type="button"
              variant={voiceOpen ? "default" : "outline"}
              size="icon"
              className="h-10 w-10 shrink-0"
              aria-label="Open Voice Assistant"
              onClick={() => setVoiceOpen((v) => !v)}
            >
              <Mic className="w-4 h-4" />
            </Button>
          </div>
        </div>

        {voiceOpen && (
          <div
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4"
            onClick={() => setVoiceOpen(false)}
          >
            <div
              className="bg-card rounded-2xl shadow-2xl border border-border w-full max-w-sm p-6 relative animate-scale-in"
              onClick={(e) => e.stopPropagation()}
            >
              <button
                type="button"
                className="absolute top-3 right-3 rounded-lg p-1.5 text-muted-foreground hover:bg-muted hover:text-foreground transition-colors"
                onClick={() => setVoiceOpen(false)}
                aria-label="Close Voice Assistant"
              >
                <X className="h-4 w-4" />
              </button>
              <VoiceSaathiAI />
            </div>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
};
