"use client";

import { useEffect, useState } from "react";
import {
  AlertCircle,
  Check,
  Copy,
  Loader2,
  RefreshCw,
  Save,
  Sparkles,
  Trash2,
} from "lucide-react";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Separator } from "@/components/ui/separator";
import { Textarea } from "@/components/ui/textarea";
import { ApiError } from "@/lib/api";
import {
  deleteAiMessageDraft,
  fetchLeadMessageDrafts,
  generateAiMessageDraft,
  saveAiMessageDraft,
  updateAiMessageDraft,
  type AiMessageDraft,
  type MessageChannel,
  type MessagePurpose,
  type MessageTone,
} from "@/lib/ai-api";

const PURPOSES: Array<{ value: MessagePurpose; label: string }> = [
  { value: "ADMISSION_FOLLOW_UP", label: "Admission follow-up" },
  { value: "INITIAL_ENQUIRY", label: "Initial enquiry response" },
  { value: "FEE_FOLLOW_UP", label: "Fee-related follow-up" },
  { value: "RE_ENGAGEMENT", label: "Inactive lead re-engagement" },
  { value: "GENERAL_ENQUIRY", label: "General enquiry" },
];

const TONES: Array<{ value: MessageTone; label: string }> = [
  { value: "PROFESSIONAL", label: "Professional" },
  { value: "FRIENDLY", label: "Friendly" },
  { value: "CONCISE", label: "Concise" },
  { value: "PERSUASIVE", label: "Persuasive" },
];

const LANGUAGES = ["English", "Hindi", "Hinglish"];

export interface MessageGeneratorLead {
  id: string;
  fullName: string;
  courseName?: string;
  status?: string;
}

export function MessageGeneratorDialog({
  open,
  onOpenChange,
  lead,
  defaultChannel = "WHATSAPP",
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  lead: MessageGeneratorLead | null;
  defaultChannel?: MessageChannel;
}) {
  const [channel, setChannel] = useState<MessageChannel>(defaultChannel);
  const [purpose, setPurpose] = useState<MessagePurpose>("ADMISSION_FOLLOW_UP");
  const [tone, setTone] = useState<MessageTone>("PROFESSIONAL");
  const [language, setLanguage] = useState("English");
  const [instructions, setInstructions] = useState("");

  const [generatedContent, setGeneratedContent] = useState("");
  const [draftText, setDraftText] = useState("");
  const [activeDraftId, setActiveDraftId] = useState<string | null>(null);
  const [savedDrafts, setSavedDrafts] = useState<AiMessageDraft[]>([]);

  const [generating, setGenerating] = useState(false);
  const [saving, setSaving] = useState(false);
  const [copied, setCopied] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open || !lead) return;
    let active = true;
    fetchLeadMessageDrafts(lead.id)
      .then((items) => {
        if (active) setSavedDrafts(items);
      })
      .catch(() => {
        if (active) setSavedDrafts([]);
      });
    return () => {
      active = false;
    };
  }, [open, lead]);

  function handleOpenChange(nextOpen: boolean) {
    if (nextOpen) {
      setChannel(defaultChannel);
      setError(null);
      setFeedback(null);
      setCopied(false);
    }
    onOpenChange(nextOpen);
  }

  if (!lead) return null;

  async function handleGenerate() {
    if (!lead || generating) return;
    setGenerating(true);
    setError(null);
    setFeedback(null);
    setCopied(false);
    try {
      const res = await generateAiMessageDraft({
        leadId: lead.id,
        channel,
        purpose,
        tone,
        language,
        instructions: instructions.trim() || undefined,
      });
      setGeneratedContent(res.draft);
      setDraftText(res.draft);
      setActiveDraftId(null);
    } catch (err) {
      setError(
        err instanceof ApiError
          ? err.message
          : "Failed to generate message draft."
      );
    } finally {
      setGenerating(false);
    }
  }

  async function handleSaveDraft() {
    if (!lead || !draftText.trim() || saving) return;
    setSaving(true);
    setError(null);
    setFeedback(null);
    try {
      if (activeDraftId) {
        const updated = await updateAiMessageDraft(activeDraftId, {
          editedContent: draftText.trim(),
          status: "edited",
        });
        setSavedDrafts((prev) =>
          prev.map((d) => (d.id === updated.id ? updated : d))
        );
        setFeedback("Draft updated.");
      } else {
        const saved = await saveAiMessageDraft({
          leadId: lead.id,
          channel,
          purpose,
          tone,
          language,
          generatedContent: generatedContent || draftText.trim(),
          editedContent: draftText.trim(),
          status:
            generatedContent && draftText.trim() !== generatedContent
              ? "edited"
              : "draft",
        });
        setSavedDrafts((prev) => [saved, ...prev]);
        setActiveDraftId(saved.id);
        setFeedback("Draft saved (not sent or logged as activity).");
      }
    } catch (err) {
      setError(
        err instanceof ApiError ? err.message : "Failed to save draft."
      );
    } finally {
      setSaving(false);
    }
  }

  async function handleCopy() {
    if (!draftText.trim()) return;
    try {
      await navigator.clipboard.writeText(draftText);
      setCopied(true);
      setFeedback("Copied to clipboard (not marked as sent).");
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setError("Could not copy to clipboard.");
    }
  }

  async function handleDeleteDraft(id: string) {
    try {
      await deleteAiMessageDraft(id);
      setSavedDrafts((prev) => prev.filter((d) => d.id !== id));
      if (activeDraftId === id) {
        setActiveDraftId(null);
      }
    } catch (err) {
      setError(
        err instanceof ApiError ? err.message : "Failed to delete draft."
      );
    }
  }

  function loadDraft(draft: AiMessageDraft) {
    setActiveDraftId(draft.id);
    setChannel(draft.channel);
    setPurpose(draft.purpose);
    setTone(draft.tone);
    setLanguage(draft.language);
    setGeneratedContent(draft.generatedContent);
    setDraftText(draft.editedContent);
    setError(null);
    setFeedback(null);
  }

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent className="max-h-[90vh] !max-w-3xl overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Sparkles className="size-4 text-primary" />
            AI Message Generator
          </DialogTitle>
          <DialogDescription>
            Draft a personalized message for <strong>{lead.fullName}</strong>
            {lead.courseName ? ` (${lead.courseName})` : ""}. Drafts are never
            sent automatically or logged as completed interactions.
          </DialogDescription>
        </DialogHeader>

        <div className="flex flex-col gap-4">
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="flex flex-col gap-1.5">
              <Label>Channel</Label>
              <Select
                value={channel}
                onValueChange={(v) => v && setChannel(v as MessageChannel)}
              >
                <SelectTrigger className="w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectGroup>
                    <SelectItem value="WHATSAPP">WhatsApp</SelectItem>
                    <SelectItem value="EMAIL">Email</SelectItem>
                  </SelectGroup>
                </SelectContent>
              </Select>
            </div>

            <div className="flex flex-col gap-1.5">
              <Label>Purpose</Label>
              <Select
                value={purpose}
                onValueChange={(v) => v && setPurpose(v as MessagePurpose)}
              >
                <SelectTrigger className="w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectGroup>
                    {PURPOSES.map((p) => (
                      <SelectItem key={p.value} value={p.value}>
                        {p.label}
                      </SelectItem>
                    ))}
                  </SelectGroup>
                </SelectContent>
              </Select>
            </div>

            <div className="flex flex-col gap-1.5">
              <Label>Tone</Label>
              <Select
                value={tone}
                onValueChange={(v) => v && setTone(v as MessageTone)}
              >
                <SelectTrigger className="w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectGroup>
                    {TONES.map((t) => (
                      <SelectItem key={t.value} value={t.value}>
                        {t.label}
                      </SelectItem>
                    ))}
                  </SelectGroup>
                </SelectContent>
              </Select>
            </div>

            <div className="flex flex-col gap-1.5">
              <Label>Language</Label>
              <Select
                value={language}
                onValueChange={(v) => v && setLanguage(v)}
              >
                <SelectTrigger className="w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectGroup>
                    {LANGUAGES.map((lang) => (
                      <SelectItem key={lang} value={lang}>
                        {lang}
                      </SelectItem>
                    ))}
                  </SelectGroup>
                </SelectContent>
              </Select>
            </div>
          </div>

          <div className="flex flex-col gap-1.5">
            <Label htmlFor="ai-msg-instructions">
              Additional instructions (optional)
            </Label>
            <Textarea
              id="ai-msg-instructions"
              value={instructions}
              onChange={(e) => setInstructions(e.target.value)}
              placeholder="e.g., Mention we can answer batch timing questions on a quick call."
              rows={2}
              maxLength={500}
            />
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Button
              type="button"
              onClick={handleGenerate}
              disabled={generating}
            >
              {generating ? (
                <Loader2 className="mr-1.5 size-4 animate-spin" />
              ) : draftText ? (
                <RefreshCw className="mr-1.5 size-4" />
              ) : (
                <Sparkles className="mr-1.5 size-4" />
              )}
              {draftText ? "Regenerate draft" : "Generate draft"}
            </Button>
          </div>

          {error ? (
            <Alert variant="destructive">
              <AlertCircle className="size-4" />
              <AlertDescription>{error}</AlertDescription>
            </Alert>
          ) : null}

          {feedback ? (
            <p className="text-xs font-medium text-primary">{feedback}</p>
          ) : null}

          <div className="flex flex-col gap-1.5">
            <Label htmlFor="ai-msg-draft">Message draft</Label>
            <Textarea
              id="ai-msg-draft"
              value={draftText}
              onChange={(e) => setDraftText(e.target.value)}
              placeholder="Generated message will appear here. You can edit it before copying or saving."
              rows={7}
            />
            <div className="flex flex-wrap justify-end gap-2 pt-1">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={handleCopy}
                disabled={!draftText.trim()}
              >
                {copied ? (
                  <Check className="mr-1.5 size-3.5" />
                ) : (
                  <Copy className="mr-1.5 size-3.5" />
                )}
                {copied ? "Copied" : "Copy"}
              </Button>
              <Button
                type="button"
                variant="secondary"
                size="sm"
                onClick={handleSaveDraft}
                disabled={!draftText.trim() || saving}
              >
                {saving ? (
                  <Loader2 className="mr-1.5 size-3.5 animate-spin" />
                ) : (
                  <Save className="mr-1.5 size-3.5" />
                )}
                {activeDraftId ? "Update draft" : "Save draft"}
              </Button>
            </div>
          </div>

          {savedDrafts.length > 0 ? (
            <>
              <Separator />
              <div className="flex flex-col gap-2">
                <h3 className="text-xs font-semibold text-muted-foreground">
                  Saved drafts ({savedDrafts.length})
                </h3>
                <div className="flex max-h-40 flex-col gap-1.5 overflow-y-auto pr-1">
                  {savedDrafts.map((d) => (
                    <div
                      key={d.id}
                      className={`flex items-start justify-between gap-2 rounded-md border p-2 text-xs ${
                        activeDraftId === d.id ? "bg-accent/50" : "bg-card"
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => loadDraft(d)}
                        className="min-w-0 flex-1 text-left"
                      >
                        <div className="mb-1 flex flex-wrap items-center gap-1">
                          <Badge variant="outline" className="text-[10px]">
                            {d.channel}
                          </Badge>
                          <Badge variant="secondary" className="text-[10px]">
                            {d.status}
                          </Badge>
                          <span className="text-[10px] text-muted-foreground">
                            {d.language}
                          </span>
                        </div>
                        <p className="line-clamp-2 text-muted-foreground">
                          {d.editedContent}
                        </p>
                      </button>
                      <button
                        type="button"
                        aria-label="Delete draft"
                        onClick={() => handleDeleteDraft(d.id)}
                        className="shrink-0 rounded p-1 text-muted-foreground hover:bg-muted hover:text-destructive"
                      >
                        <Trash2 className="size-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            </>
          ) : null}
        </div>
      </DialogContent>
    </Dialog>
  );
}
