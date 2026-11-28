import { useState, useRef, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { askSaathiAI, type ChatMessage } from "@/services/aiService";
import { useToast } from "@/hooks/use-toast";
import { Mic, MicOff, Volume2, Loader2, VolumeX } from "lucide-react";

export const VoiceSaathiAI = () => {
  const [isListening, setIsListening] = useState(false);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [isProcessing, setIsProcessing] = useState(false);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [transcript, setTranscript] = useState("");

  const recognitionRef = useRef<any>(null);
  const synthRef = useRef<SpeechSynthesis | null>(null);
  const { toast } = useToast();

  useEffect(() => {
    synthRef.current = window.speechSynthesis;

    const SpeechRecognition =
      (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;

    if (SpeechRecognition) {
      recognitionRef.current = new SpeechRecognition();
      recognitionRef.current.continuous = false;
      recognitionRef.current.interimResults = true;
      recognitionRef.current.lang = "en-IN";

      recognitionRef.current.onstart = () => {
        setIsListening(true);
      };

      recognitionRef.current.onresult = (event: any) => {
        const current = event.resultIndex;
        const currentTranscript = event.results[current][0].transcript;
        setTranscript(currentTranscript);

        if (event.results[current].isFinal) {
          handleVoiceInput(currentTranscript);
        }
      };

      recognitionRef.current.onerror = (event: any) => {
        setIsListening(false);
        if (event.error === "no-speech") {
          toast({
            title: "No speech detected",
            description: "Please try speaking clearly into your microphone.",
            variant: "destructive",
          });
        }
      };

      recognitionRef.current.onend = () => {
        setIsListening(false);
      };
    } else {
      toast({
        title: "Voice not supported",
        description: "Your browser doesn't support voice recognition.",
        variant: "destructive",
      });
    }

    const greetingTimer = setTimeout(() => {
      speak("Namaste! I am Saathi AI, your agricultural voice assistant. How can I help you today?");
    }, 400);

    return () => {
      clearTimeout(greetingTimer);
      if (recognitionRef.current) {
        recognitionRef.current.stop();
      }
      if (synthRef.current) {
        synthRef.current.cancel();
      }
    };
  }, []);

  const speak = (text: string) => {
    if (!synthRef.current) return;
    synthRef.current.cancel();

    const utterance = new SpeechSynthesisUtterance(text);
    const voices = synthRef.current.getVoices();
    const indianVoice = voices.find(
      (voice) => voice.lang.includes("en-IN") || voice.lang.includes("hi-IN")
    );
    const englishVoice = voices.find((voice) => voice.lang.includes("en"));

    utterance.voice = indianVoice || englishVoice || voices[0];
    utterance.rate = 0.92;
    utterance.pitch = 1;
    utterance.volume = 1;

    utterance.onstart = () => setIsSpeaking(true);
    utterance.onend = () => setIsSpeaking(false);
    utterance.onerror = () => setIsSpeaking(false);

    synthRef.current.speak(utterance);
  };

  const handleVoiceInput = async (userMessage: string) => {
    setTranscript("");
    setIsProcessing(true);

    const newMessages: ChatMessage[] = [...messages, { role: "user", content: userMessage }];
    setMessages(newMessages);

    try {
      const data = await askSaathiAI(userMessage, messages);
      const assistantMessage: ChatMessage = { role: "assistant", content: data.response };
      setMessages([...newMessages, assistantMessage]);
      speak(data.response);
    } catch (error: any) {
      const errorMessage = "I encountered an issue answering that. Please try again.";
      speak(errorMessage);
      toast({
        variant: "destructive",
        title: "Voice assistant error",
        description: error.message || "Failed to get response from Saathi AI",
      });
    } finally {
      setIsProcessing(false);
    }
  };

  const toggleListening = () => {
    if (!recognitionRef.current) {
      toast({
        title: "Voice not supported",
        description: "Your browser doesn't support voice recognition.",
        variant: "destructive",
      });
      return;
    }

    if (isListening) {
      recognitionRef.current.stop();
    } else {
      if (synthRef.current) {
        synthRef.current.cancel();
      }
      setTranscript("");
      recognitionRef.current.start();
    }
  };

  const stopSpeaking = () => {
    if (synthRef.current) {
      synthRef.current.cancel();
      setIsSpeaking(false);
    }
  };

  return (
    <div className="flex flex-col items-center gap-5 py-2">
      <div className="text-center space-y-1">
        <h3 className="font-display font-bold text-lg text-foreground flex items-center gap-2 justify-center">
          <Volume2 className="w-5 h-5 text-primary" />
          Saathi Voice Assistant
        </h3>
        <p className="text-xs text-muted-foreground">
          Hindi & English hands-free agricultural guidance
        </p>
      </div>

      <div className="w-full min-h-[76px] rounded-xl bg-muted/60 border border-border p-4 flex items-center justify-center text-center">
        {isProcessing ? (
          <div className="flex items-center gap-2 text-sm text-foreground">
            <Loader2 className="w-4 h-4 animate-spin text-primary" />
            <span>Processing your question...</span>
          </div>
        ) : isListening ? (
          <div className="space-y-1">
            <p className="text-xs font-medium text-primary">Listening</p>
            <p className="text-sm font-medium text-foreground">
              {transcript || "Speak clearly now..."}
            </p>
          </div>
        ) : isSpeaking ? (
          <p className="text-sm font-medium text-primary">Speaking response...</p>
        ) : (
          <p className="text-sm text-muted-foreground">
            Tap the microphone button to speak
          </p>
        )}
      </div>

      <div className="flex items-center gap-3">
        <Button
          size="lg"
          variant={isListening ? "destructive" : "default"}
          className="rounded-full h-14 w-14 btn-lift"
          onClick={toggleListening}
          disabled={isProcessing || isSpeaking}
          aria-label={isListening ? "Stop listening" : "Start listening"}
        >
          {isListening ? <MicOff className="w-5 h-5" /> : <Mic className="w-5 h-5" />}
        </Button>

        {isSpeaking && (
          <Button
            size="lg"
            variant="outline"
            className="rounded-full h-14 w-14"
            onClick={stopSpeaking}
            aria-label="Stop speaking"
          >
            <VolumeX className="w-5 h-5" />
          </Button>
        )}
      </div>

      <p className="text-xs text-center text-muted-foreground">
        Ask about weather, crop diseases, or government schemes
      </p>
    </div>
  );
};
