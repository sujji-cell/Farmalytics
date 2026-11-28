import { useState } from "react";
import { motion } from "framer-motion";
import { supabase, isSupabaseConfigured } from "@/integrations/supabase/client";
import { diagnosePlantImage, type PlantDiagnosisResult } from "@/services/aiService";
import { ensureUserProfile } from "@/services/profileService";
import { Button } from "@/components/ui/button";
import { useToast } from "@/hooks/use-toast";
import {
  Upload,
  Loader2,
  ScanLine,
  CheckCircle2,
  RefreshCw,
  AlertTriangle,
  Sprout,
  FlaskConical,
  ShieldCheck,
  Clock,
  Eye,
} from "lucide-react";
import { AppShell } from "@/components/layout/AppShell";

const getSeverityAccent = (severity: string) => {
  const normalized = severity.toLowerCase();
  if (normalized.includes("healthy")) {
    return {
      dot: "bg-emerald-600",
      text: "text-emerald-800 dark:text-emerald-300",
      surface: "bg-emerald-50 border-emerald-200 dark:bg-emerald-950/30 dark:border-emerald-900",
    };
  }
  if (normalized.includes("mild")) {
    return {
      dot: "bg-amber-500",
      text: "text-amber-800 dark:text-amber-300",
      surface: "bg-amber-50 border-amber-200 dark:bg-amber-950/30 dark:border-amber-900",
    };
  }
  if (normalized.includes("severe")) {
    return {
      dot: "bg-red-600",
      text: "text-red-800 dark:text-red-300",
      surface: "bg-red-50 border-red-200 dark:bg-red-950/30 dark:border-red-900",
    };
  }
  return {
    dot: "bg-orange-500",
    text: "text-orange-800 dark:text-orange-300",
    surface: "bg-orange-50 border-orange-200 dark:bg-orange-950/30 dark:border-orange-900",
  };
};

const PlantDiagnosis = () => {
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [isDragging, setIsDragging] = useState(false);
  const [diagnosis, setDiagnosis] = useState<PlantDiagnosisResult | null>(null);
  const { toast } = useToast();

  const applyFile = (file: File | undefined) => {
    if (!file || !file.type.startsWith("image/")) return;
    setSelectedFile(file);
    setPreviewUrl(URL.createObjectURL(file));
    setDiagnosis(null);
  };

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    applyFile(e.target.files?.[0]);
  };

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragging(false);
    applyFile(e.dataTransfer.files?.[0]);
  };

  const handleReset = () => {
    setSelectedFile(null);
    setPreviewUrl(null);
    setDiagnosis(null);
  };

  const handleAnalyze = async () => {
    if (!selectedFile) return;

    setIsAnalyzing(true);
    try {
      let publicUrl: string | undefined;

      if (isSupabaseConfigured) {
        const fileExt = selectedFile.name.split(".").pop();
        const fileName = `${Date.now()}-${Math.random().toString(36).slice(2)}.${fileExt}`;
        const { error: uploadError } = await supabase.storage
          .from("plant-images")
          .upload(fileName, selectedFile);

        if (!uploadError) {
          const { data: urlData } = supabase.storage
            .from("plant-images")
            .getPublicUrl(fileName);
          publicUrl = urlData.publicUrl;
        }
      }

      const data = await diagnosePlantImage(selectedFile, publicUrl);

      if (isSupabaseConfigured) {
        const {
          data: { user },
        } = await supabase.auth.getUser();
        if (user) {
          await ensureUserProfile(user);
          await supabase.from("plant_diagnoses").insert({
            user_id: user.id,
            image_url: publicUrl || "",
            diagnosis: data.diagnosis,
            disease_detected: data.disease,
            confidence: data.confidence,
            recommendations: data.recommendations,
            status: "completed",
          });
        }
      }

      setDiagnosis(data);
      toast({
        title: "Analysis complete",
        description: "Your crop sample has been diagnosed.",
      });
    } catch (error: unknown) {
      const message = error instanceof Error ? error.message : "Could not analyze image.";
      toast({
        variant: "destructive",
        title: "Analysis failed",
        description: message,
      });
    } finally {
      setIsAnalyzing(false);
    }
  };

  const severityAccent = diagnosis ? getSeverityAccent(diagnosis.severity) : null;
  const hasTreatments =
    Boolean(diagnosis?.organicTreatment.length) ||
    Boolean(diagnosis?.chemicalTreatment.length);

  return (
    <AppShell
      title="Plant Diagnosis"
      subtitle="Upload a clear photograph of affected crop leaves or stems for AI-powered disease identification and step-by-step care."
    >
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Upload & Preview Column */}
        <section className="lg:col-span-5 lg:sticky lg:top-24 bg-card border border-border rounded-xl p-6 space-y-5">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-semibold text-foreground">Crop Sample Photo</h2>
            {previewUrl && (
              <button
                type="button"
                onClick={handleReset}
                className="inline-flex items-center gap-1.5 text-xs font-medium text-muted-foreground hover:text-foreground transition-colors"
              >
                <RefreshCw className="h-3.5 w-3.5" />
                Change photo
              </button>
            )}
          </div>

          {!previewUrl ? (
            <div
              onDragOver={(e) => {
                e.preventDefault();
                setIsDragging(true);
              }}
              onDragLeave={() => setIsDragging(false)}
              onDrop={handleDrop}
              className={`border-2 border-dashed rounded-xl p-10 text-center transition-all duration-150 ${
                isDragging
                  ? "border-primary bg-primary/[0.06]"
                  : "border-border hover:border-primary/50 hover:bg-muted/30"
              }`}
            >
              <input
                type="file"
                accept="image/*"
                onChange={handleFileSelect}
                className="hidden"
                id="file-upload"
              />
              <label
                htmlFor="file-upload"
                className="cursor-pointer flex flex-col items-center space-y-3"
              >
                <div className="h-12 w-12 rounded-xl bg-primary/[0.09] text-primary flex items-center justify-center">
                  <Upload className="w-5 h-5" />
                </div>
                <div className="space-y-1">
                  <p className="text-sm font-medium text-foreground">
                    Click to upload or drag an image here
                  </p>
                  <p className="text-xs text-muted-foreground">
                    PNG, JPG or WEBP · Natural daylight works best
                  </p>
                </div>
              </label>
            </div>
          ) : (
            <div className="space-y-4">
              <div className="relative overflow-hidden rounded-xl border border-border bg-muted aspect-[4/3]">
                <img
                  src={previewUrl}
                  alt="Uploaded plant sample preview"
                  className="w-full h-full object-cover"
                />
              </div>
              <Button
                onClick={handleAnalyze}
                disabled={isAnalyzing}
                className="w-full h-11 btn-lift font-semibold"
              >
                {isAnalyzing ? (
                  <>
                    <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                    Analyzing crop sample...
                  </>
                ) : (
                  <>
                    <ScanLine className="w-4 h-4 mr-2" />
                    Run AI Diagnosis
                  </>
                )}
              </Button>
            </div>
          )}

          <div className="pt-4 border-t border-border text-xs text-muted-foreground space-y-1.5">
            <p className="font-medium text-foreground">Photo tips for higher accuracy</p>
            <p>
              Focus closely on symptomatic leaves, spots, or fruits in even outdoor daylight
              without harsh shadows.
            </p>
          </div>
        </section>

        {/* Diagnosis Report Column */}
        <section className="lg:col-span-7 bg-card border border-border rounded-xl p-6 sm:p-8 min-h-[380px] flex flex-col">
          {diagnosis ? (
            <motion.div
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.28, ease: [0.16, 1, 0.3, 1] }}
              className="space-y-7"
            >
              {/* Header: Disease + Severity + Confidence */}
              <div className="space-y-4 pb-5 border-b border-border">
                <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
                  <div className="space-y-2">
                    <div className="flex flex-wrap items-center gap-3 text-xs font-medium">
                      <span className="inline-flex items-center gap-1.5 text-primary">
                        <CheckCircle2 className="h-4 w-4" />
                        Diagnosis Complete
                      </span>
                      {diagnosis.severity && severityAccent && (
                        <span
                          className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-md border text-xs font-semibold ${severityAccent.surface} ${severityAccent.text}`}
                        >
                          <span className={`h-1.5 w-1.5 rounded-full ${severityAccent.dot}`} />
                          {diagnosis.severity}
                          {diagnosis.severity !== "Healthy" && diagnosis.severityScore > 0
                            ? ` (${diagnosis.severityScore}/100)`
                            : ""}
                        </span>
                      )}
                    </div>
                    <h2 className="text-2xl font-bold text-foreground tracking-tight">
                      {diagnosis.disease || "No disease detected"}
                    </h2>
                  </div>

                  {typeof diagnosis.confidence === "number" && (
                    <div className="sm:text-right shrink-0">
                      <p className="text-xs text-muted-foreground">Confidence</p>
                      <p className="font-mono text-2xl font-semibold text-primary tabular-data">
                        {diagnosis.confidence}%
                      </p>
                    </div>
                  )}
                </div>

                {/* Transparent Diagnostic Score Breakdown */}
                {diagnosis.confidenceBreakdown && (
                  <div className="rounded-lg border border-border/70 bg-muted/25 p-3.5 space-y-2.5">
                    <div className="grid grid-cols-3 gap-3 text-xs">
                      <div className="space-y-1">
                        <div className="flex items-center justify-between text-muted-foreground">
                          <span>Severity Index</span>
                          <span className="font-mono font-semibold text-foreground tabular-data">
                            {diagnosis.confidenceBreakdown.severityScore}%
                          </span>
                        </div>
                        <div className="h-1.5 rounded-full bg-muted overflow-hidden">
                          <div
                            className={`h-full rounded-full ${severityAccent?.dot || "bg-primary"}`}
                            style={{ width: `${diagnosis.confidenceBreakdown.severityScore}%` }}
                          />
                        </div>
                      </div>

                      <div className="space-y-1">
                        <div className="flex items-center justify-between text-muted-foreground">
                          <span>Symptom Match</span>
                          <span className="font-mono font-semibold text-foreground tabular-data">
                            {diagnosis.confidenceBreakdown.symptomMatch}%
                          </span>
                        </div>
                        <div className="h-1.5 rounded-full bg-muted overflow-hidden">
                          <div
                            className="h-full rounded-full bg-primary"
                            style={{ width: `${diagnosis.confidenceBreakdown.symptomMatch}%` }}
                          />
                        </div>
                      </div>

                      <div className="space-y-1">
                        <div className="flex items-center justify-between text-muted-foreground">
                          <span>Photo Clarity</span>
                          <span className="font-mono font-semibold text-foreground tabular-data">
                            {diagnosis.confidenceBreakdown.imageClarity}%
                          </span>
                        </div>
                        <div className="h-1.5 rounded-full bg-muted overflow-hidden">
                          <div
                            className="h-full rounded-full bg-emerald-600/80"
                            style={{ width: `${diagnosis.confidenceBreakdown.imageClarity}%` }}
                          />
                        </div>
                      </div>
                    </div>

                    {diagnosis.confidenceBreakdown.note && (
                      <p className="text-xs text-muted-foreground leading-snug pt-1 border-t border-border/60">
                        {diagnosis.confidenceBreakdown.note}
                      </p>
                    )}
                  </div>
                )}
              </div>

              {/* Overview & Visible Signs */}
              <div className="space-y-4">
                {diagnosis.summary && (
                  <p className="text-sm sm:text-base text-foreground/90 leading-relaxed">
                    {diagnosis.summary}
                  </p>
                )}

                {diagnosis.symptoms.length > 0 && (
                  <div className="rounded-lg bg-muted/40 border border-border/70 p-4 space-y-2.5">
                    <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                      <Eye className="h-3.5 w-3.5 text-primary" />
                      <span>Key Signs Observed</span>
                    </div>
                    <ul className="space-y-1.5">
                      {diagnosis.symptoms.map((symptom, idx) => (
                        <li
                          key={idx}
                          className="flex items-start gap-2.5 text-sm text-foreground/85 leading-snug"
                        >
                          <span className="mt-1.5 h-1.5 w-1.5 rounded-full bg-primary shrink-0" />
                          <span>{symptom}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>

              {/* Immediate Actions */}
              {diagnosis.immediateActions.length > 0 && (
                <div className="rounded-xl border border-amber-200/90 bg-amber-50/60 dark:bg-amber-950/20 dark:border-amber-900/60 p-5 space-y-3">
                  <div className="flex items-center gap-2 text-amber-900 dark:text-amber-300">
                    <AlertTriangle className="h-4 w-4 shrink-0" />
                    <h3 className="text-sm font-semibold">Immediate Action (Do This Today)</h3>
                  </div>
                  <ol className="space-y-2">
                    {diagnosis.immediateActions.map((step, idx) => (
                      <li
                        key={idx}
                        className="flex items-start gap-3 text-sm text-foreground/90 leading-relaxed"
                      >
                        <span className="font-mono text-xs font-semibold text-amber-800 dark:text-amber-300 bg-amber-100 dark:bg-amber-900/40 h-5 w-5 rounded flex items-center justify-center shrink-0 mt-0.5">
                          {idx + 1}
                        </span>
                        <span>{step}</span>
                      </li>
                    ))}
                  </ol>
                </div>
              )}

              {/* Treatment Section (Organic & Chemical) */}
              {hasTreatments && (
                <div className="space-y-4 pt-2 border-t border-border">
                  <div>
                    <h3 className="text-base font-semibold text-foreground">Treatment Plan</h3>
                    <p className="text-xs text-muted-foreground mt-0.5">
                      Choose organic bio-controls for mild or preventive care, or targeted chemical
                      sprays for active infections.
                    </p>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {diagnosis.organicTreatment.length > 0 && (
                      <div className="rounded-xl border border-emerald-200/80 bg-emerald-50/40 dark:bg-emerald-950/15 dark:border-emerald-900/60 p-4 space-y-3">
                        <div className="flex items-center gap-2 text-emerald-900 dark:text-emerald-300">
                          <Sprout className="h-4 w-4 shrink-0" />
                          <h4 className="text-sm font-semibold">Organic Treatment</h4>
                        </div>
                        <ul className="space-y-2.5">
                          {diagnosis.organicTreatment.map((item, idx) => (
                            <li
                              key={idx}
                              className="flex items-start gap-2.5 text-sm text-foreground/85 leading-relaxed"
                            >
                              <span className="mt-2 h-1.5 w-1.5 rounded-full bg-emerald-600 shrink-0" />
                              <span>{item}</span>
                            </li>
                          ))}
                        </ul>
                      </div>
                    )}

                    {diagnosis.chemicalTreatment.length > 0 && (
                      <div className="rounded-xl border border-border bg-background/70 p-4 space-y-3">
                        <div className="flex items-center gap-2 text-foreground">
                          <FlaskConical className="h-4 w-4 text-primary shrink-0" />
                          <h4 className="text-sm font-semibold">Chemical Treatment</h4>
                        </div>
                        <ul className="space-y-2.5">
                          {diagnosis.chemicalTreatment.map((item, idx) => (
                            <li
                              key={idx}
                              className="flex items-start gap-2.5 text-sm text-foreground/85 leading-relaxed"
                            >
                              <span className="mt-2 h-1.5 w-1.5 rounded-full bg-primary shrink-0" />
                              <span>{item}</span>
                            </li>
                          ))}
                        </ul>
                      </div>
                    )}
                  </div>
                </div>
              )}

              {/* Prevention Section */}
              {diagnosis.prevention.length > 0 && (
                <div className="space-y-3 pt-4 border-t border-border">
                  <div className="flex items-center gap-2 text-foreground">
                    <ShieldCheck className="h-4 w-4 text-primary shrink-0" />
                    <h3 className="text-base font-semibold">Prevention & Future Care</h3>
                  </div>
                  <ul className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    {diagnosis.prevention.map((tip, idx) => (
                      <li
                        key={idx}
                        className="flex items-start gap-2.5 rounded-lg border border-border/70 bg-muted/25 p-3 text-sm text-foreground/85 leading-snug"
                      >
                        <CheckCircle2 className="h-4 w-4 text-primary shrink-0 mt-0.5" />
                        <span>{tip}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {/* Expected Recovery Footer */}
              {diagnosis.recoveryTimeline && (
                <div className="flex items-start gap-3 rounded-lg bg-primary/[0.05] border border-primary/15 px-4 py-3 text-sm">
                  <Clock className="h-4 w-4 text-primary shrink-0 mt-0.5" />
                  <div>
                    <span className="font-semibold text-foreground">Expected Recovery: </span>
                    <span className="text-muted-foreground">{diagnosis.recoveryTimeline}</span>
                  </div>
                </div>
              )}
            </motion.div>
          ) : (
            <div className="flex-1 flex flex-col items-center justify-center text-center py-12 max-w-md mx-auto space-y-3">
              <div className="h-12 w-12 rounded-xl bg-muted flex items-center justify-center text-muted-foreground">
                <ScanLine className="h-5 w-5" />
              </div>
              <h2 className="text-lg font-semibold text-foreground">
                Ready for crop inspection
              </h2>
              <p className="text-sm text-muted-foreground leading-relaxed">
                Upload a leaf, stem, or fruit photo on the left and click Run AI Diagnosis. You will
                receive a clear breakdown of symptoms, organic & chemical treatments, and prevention
                steps.
              </p>
            </div>
          )}
        </section>
      </div>
    </AppShell>
  );
};

export default PlantDiagnosis;
