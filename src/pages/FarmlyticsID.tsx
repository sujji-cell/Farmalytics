import React, { useEffect, useState } from "react";
import { motion } from "framer-motion";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { useToast } from "@/hooks/use-toast";
import { ArrowRight, ArrowLeft, CheckCircle2, Edit3, IdCard, Upload } from "lucide-react";
import { AppShell } from "@/components/layout/AppShell";
import { BrandMark } from "@/components/layout/BrandMark";

interface FormData {
  fullName?: string;
  aadhaar?: string;
  mobile?: string;
  dob?: string;
  age?: number;
  farmerPhotoBase64?: string;
  landArea?: string;
  village?: string;
  ulpin?: string;
  lpcType?: "upload" | "text";
  lpcFileBase64?: string;
  lpcText?: string;
  farmanalyticsNumber?: string;
}

type Step = "form1" | "form2" | "idCard";

const FarmlyticsID: React.FC = () => {
  const { toast } = useToast();
  const [currentStep, setCurrentStep] = useState<Step>("form1");
  const [formData, setFormData] = useState<FormData>({ lpcType: "upload" });

  useEffect(() => {
    let savedData: FormData = { lpcType: "upload" };
    try {
      const saved = localStorage.getItem("farmlytics_form_data");
      if (saved) {
        savedData = { ...savedData, ...JSON.parse(saved) };
      }
    } catch {
      // Ignore malformed localStorage data
    }
    setFormData(savedData);
    setCurrentStep(savedData.farmanalyticsNumber ? "idCard" : "form1");
  }, []);

  const persistFormData = (next: FormData) => {
    localStorage.setItem("farmlytics_form_data", JSON.stringify(next));
  };

  const handlePhotoFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (evt) => {
      setFormData((prev) => ({
        ...prev,
        farmerPhotoBase64: evt.target?.result as string,
      }));
    };
    reader.readAsDataURL(file);
  };

  const handleLPCFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (evt) => {
      setFormData((prev) => ({
        ...prev,
        lpcFileBase64: evt.target?.result as string,
      }));
    };
    reader.readAsDataURL(file);
  };

  const handleForm1Submit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const fullName = (formData.fullName || "").trim();
    const aadhaar = (formData.aadhaar || "").trim();
    const mobile = (formData.mobile || "").trim();
    const dob = formData.dob || "";

    if (!fullName || !/^\d{12}$/.test(aadhaar) || !mobile || !dob || !formData.farmerPhotoBase64) {
      toast({
        variant: "destructive",
        title: "Incomplete personal details",
        description: "Please fill all fields, upload a farmer photo, and enter a 12-digit Aadhaar number.",
      });
      return;
    }

    const age = Math.floor(
      (Date.now() - new Date(dob).getTime()) / (365.25 * 24 * 60 * 60 * 1000)
    );
    const updated = { ...formData, fullName, aadhaar, mobile, dob, age };
    setFormData(updated);
    persistFormData(updated);
    setCurrentStep("form2");
  };

  const handleForm2Submit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const landArea = (formData.landArea || "").trim();
    const village = (formData.village || "").trim();
    const ulpin = (formData.ulpin || "").trim();
    const lpcType = formData.lpcType || "upload";
    const lpcValid = lpcType === "upload" ? !!formData.lpcFileBase64 : !!formData.lpcText?.trim();

    if (!landArea || !village || !/^\d{14}$/.test(ulpin) || !lpcValid) {
      toast({
        variant: "destructive",
        title: "Incomplete land record",
        description: "Ensure land area, village, a 14-digit ULPIN, and LPC details are provided.",
      });
      return;
    }

    const yearSuffix = new Date().getFullYear().toString().slice(-2);
    const aadhaarLast4 = formData.aadhaar?.slice(-4) || "0000";
    const ulpinLast4 = ulpin.slice(-4);
    const random3 = Math.floor(100 + Math.random() * 900);
    const farmanalyticsNumber = `FA-${yearSuffix}-${aadhaarLast4}-${ulpinLast4}-${random3}`;

    const updated = { ...formData, landArea, village, ulpin, lpcType, farmanalyticsNumber };
    setFormData(updated);
    persistFormData(updated);
    setCurrentStep("idCard");
    toast({
      title: "Farmlytics ID generated",
      description: `Your digital ID ${farmanalyticsNumber} is ready.`,
    });
  };

  const steps = [
    { id: "form1", label: "01. Personal Details" },
    { id: "form2", label: "02. Land & ULPIN" },
    { id: "idCard", label: "03. Digital ID Card" },
  ] as const;

  return (
    <AppShell
      title="Farmlytics ID"
      subtitle="Generate and store your permanent ULPIN-linked digital Farmer Identity card."
    >
      <div className="max-w-2xl space-y-6">
        {/* Step Indicator */}
        <div className="flex flex-wrap items-center gap-3 text-xs font-medium">
          {steps.map((step, idx) => {
            const active = currentStep === step.id;
            return (
              <React.Fragment key={step.id}>
                <span className={active ? "text-primary font-semibold" : "text-muted-foreground"}>
                  {step.label}
                </span>
                {idx < steps.length - 1 && (
                  <span aria-hidden="true" className="text-border">
                    /
                  </span>
                )}
              </React.Fragment>
            );
          })}
        </div>

        {/* Step 1: Personal Details */}
        {currentStep === "form1" && (
          <motion.form
            key="form1"
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.24, ease: [0.16, 1, 0.3, 1] }}
            onSubmit={handleForm1Submit}
            className="bg-card border border-border rounded-xl p-6 sm:p-8 space-y-5"
          >
            <div>
              <h2 className="text-xl font-bold text-foreground">Personal Information</h2>
              <p className="text-sm text-muted-foreground mt-0.5">
                Enter your identity details as recorded on official land documents.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="fid-name">Full Name *</Label>
                <Input
                  id="fid-name"
                  required
                  placeholder="Ramesh Kumar"
                  value={formData.fullName || ""}
                  onChange={(e) => setFormData({ ...formData, fullName: e.target.value })}
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="fid-aadhaar">Aadhaar Number (12 digits) *</Label>
                <Input
                  id="fid-aadhaar"
                  required
                  maxLength={12}
                  pattern="\d{12}"
                  placeholder="123456789012"
                  className="font-mono tabular-data"
                  value={formData.aadhaar || ""}
                  onChange={(e) => setFormData({ ...formData, aadhaar: e.target.value })}
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="fid-mobile">Mobile Number *</Label>
                <Input
                  id="fid-mobile"
                  required
                  placeholder="+91 98765 43210"
                  className="font-mono tabular-data"
                  value={formData.mobile || ""}
                  onChange={(e) => setFormData({ ...formData, mobile: e.target.value })}
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="fid-dob">Date of Birth *</Label>
                <Input
                  id="fid-dob"
                  required
                  type="date"
                  value={formData.dob || ""}
                  onChange={(e) => setFormData({ ...formData, dob: e.target.value })}
                />
              </div>
            </div>

            <div className="space-y-2.5">
              <Label htmlFor="fid-photo">Farmer Portrait Photo *</Label>
              <div className="flex items-center gap-4">
                {formData.farmerPhotoBase64 ? (
                  <img
                    src={formData.farmerPhotoBase64}
                    alt="Farmer portrait preview"
                    className="w-16 h-16 rounded-full object-cover border border-border"
                  />
                ) : (
                  <div className="w-16 h-16 rounded-full bg-muted border border-border flex items-center justify-center text-muted-foreground">
                    <IdCard className="h-6 w-6" />
                  </div>
                )}
                <label
                  htmlFor="fid-photo"
                  className="inline-flex items-center gap-2 px-4 py-2 rounded-lg border border-border bg-background text-sm font-medium text-foreground hover:border-primary/40 cursor-pointer transition-colors"
                >
                  <Upload className="h-4 w-4 text-primary" />
                  {formData.farmerPhotoBase64 ? "Replace Photo" : "Upload Photo"}
                </label>
                <input
                  id="fid-photo"
                  type="file"
                  accept="image/*"
                  onChange={handlePhotoFileChange}
                  className="hidden"
                />
              </div>
            </div>

            <div className="pt-2 flex justify-end">
              <Button type="submit" className="btn-lift px-6">
                Continue to Land Record
                <ArrowRight className="ml-2 h-4 w-4" />
              </Button>
            </div>
          </motion.form>
        )}

        {/* Step 2: Land & ULPIN */}
        {currentStep === "form2" && (
          <motion.form
            key="form2"
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.24, ease: [0.16, 1, 0.3, 1] }}
            onSubmit={handleForm2Submit}
            className="bg-card border border-border rounded-xl p-6 sm:p-8 space-y-5"
          >
            <div>
              <h2 className="text-xl font-bold text-foreground">Land Parcel & ULPIN</h2>
              <p className="text-sm text-muted-foreground mt-0.5">
                Link your Unique Land Parcel Identification Number and Land Possession Certificate.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="fid-area">Land Area (in acres) *</Label>
                <Input
                  id="fid-area"
                  required
                  placeholder="e.g., 4.5"
                  className="font-mono tabular-data"
                  value={formData.landArea || ""}
                  onChange={(e) => setFormData({ ...formData, landArea: e.target.value })}
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="fid-village">Village / Block *</Label>
                <Input
                  id="fid-village"
                  required
                  placeholder="Village name"
                  value={formData.village || ""}
                  onChange={(e) => setFormData({ ...formData, village: e.target.value })}
                />
              </div>
            </div>

            <div className="space-y-2">
              <Label htmlFor="fid-ulpin">ULPIN (14 digits) *</Label>
              <Input
                id="fid-ulpin"
                required
                maxLength={14}
                pattern="\d{14}"
                placeholder="14-digit land parcel number"
                className="font-mono tabular-data"
                value={formData.ulpin || ""}
                onChange={(e) => setFormData({ ...formData, ulpin: e.target.value })}
              />
            </div>

            <div className="space-y-3">
              <Label>LPC Documentation Mode</Label>
              <div className="inline-flex p-1 bg-muted rounded-lg gap-1">
                <button
                  type="button"
                  onClick={() => setFormData({ ...formData, lpcType: "upload" })}
                  className={`px-3.5 py-1.5 rounded-md text-xs font-medium transition-all ${
                    formData.lpcType !== "text"
                      ? "bg-card text-foreground shadow-sm"
                      : "text-muted-foreground hover:text-foreground"
                  }`}
                >
                  Upload Document
                </button>
                <button
                  type="button"
                  onClick={() => setFormData({ ...formData, lpcType: "text" })}
                  className={`px-3.5 py-1.5 rounded-md text-xs font-medium transition-all ${
                    formData.lpcType === "text"
                      ? "bg-card text-foreground shadow-sm"
                      : "text-muted-foreground hover:text-foreground"
                  }`}
                >
                  Enter Certificate Text
                </button>
              </div>

              {formData.lpcType === "text" ? (
                <Textarea
                  placeholder="Enter LPC reference number or official summary..."
                  value={formData.lpcText || ""}
                  onChange={(e) => setFormData({ ...formData, lpcText: e.target.value })}
                  rows={3}
                />
              ) : (
                <div className="flex items-center gap-3">
                  <label
                    htmlFor="fid-lpc-file"
                    className="inline-flex items-center gap-2 px-4 py-2 rounded-lg border border-border bg-background text-sm font-medium text-foreground hover:border-primary/40 cursor-pointer transition-colors"
                  >
                    <Upload className="h-4 w-4 text-primary" />
                    Choose LPC File
                  </label>
                  <input
                    id="fid-lpc-file"
                    type="file"
                    onChange={handleLPCFileChange}
                    className="hidden"
                  />
                  {formData.lpcFileBase64 && (
                    <span className="inline-flex items-center gap-1 text-xs font-medium text-primary">
                      <CheckCircle2 className="h-4 w-4" />
                      Document attached
                    </span>
                  )}
                </div>
              )}
            </div>

            <div className="pt-2 flex items-center justify-between gap-3">
              <Button type="button" variant="outline" onClick={() => setCurrentStep("form1")}>
                <ArrowLeft className="mr-2 h-4 w-4" />
                Back
              </Button>
              <Button type="submit" className="btn-lift px-6">
                Generate Digital ID
              </Button>
            </div>
          </motion.form>
        )}

        {/* Step 3: Issued Digital ID Card */}
        {currentStep === "idCard" && (
          <motion.div
            key="idCard"
            initial={{ opacity: 0, scale: 0.98 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: 0.28, ease: [0.16, 1, 0.3, 1] }}
            className="space-y-5"
          >
            <div className="rounded-2xl bg-evergreen-surface text-white p-7 sm:p-8 border border-white/10 shadow-xl space-y-6">
              <div className="flex items-center justify-between border-b border-white/15 pb-4">
                <BrandMark inverted />
                <span className="text-xs font-mono text-emerald-200/85">
                  Verified Farmer Identity
                </span>
              </div>

              <div className="flex flex-col sm:flex-row items-start sm:items-center gap-6">
                {formData.farmerPhotoBase64 && (
                  <img
                    src={formData.farmerPhotoBase64}
                    alt={formData.fullName || "Farmer portrait"}
                    className="w-24 h-24 rounded-xl object-cover border-2 border-emerald-400/40 shrink-0"
                  />
                )}

                <div className="space-y-1.5 min-w-0">
                  <p className="text-xs text-emerald-200/80">Cardholder</p>
                  <h2 className="text-2xl font-bold text-white truncate">{formData.fullName}</h2>
                  <p className="font-mono text-base font-semibold text-[#E3A42B] tabular-data tracking-wide">
                    {formData.farmanalyticsNumber}
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 pt-4 border-t border-white/15 text-xs">
                <div>
                  <p className="text-emerald-200/70">Age</p>
                  <p className="font-mono font-medium text-white mt-0.5 tabular-data">
                    {formData.age} yrs
                  </p>
                </div>
                <div>
                  <p className="text-emerald-200/70">Village</p>
                  <p className="font-medium text-white mt-0.5 truncate">{formData.village}</p>
                </div>
                <div>
                  <p className="text-emerald-200/70">Land Area</p>
                  <p className="font-mono font-medium text-white mt-0.5 tabular-data">
                    {formData.landArea} acres
                  </p>
                </div>
                <div>
                  <p className="text-emerald-200/70">ULPIN</p>
                  <p className="font-mono font-medium text-white mt-0.5 tabular-data truncate">
                    {formData.ulpin}
                  </p>
                </div>
              </div>
            </div>

            <div className="flex justify-end">
              <Button variant="outline" onClick={() => setCurrentStep("form1")}>
                <Edit3 className="mr-2 h-4 w-4" />
                Edit ID Information
              </Button>
            </div>
          </motion.div>
        )}
      </div>
    </AppShell>
  );
};

export default FarmlyticsID;
