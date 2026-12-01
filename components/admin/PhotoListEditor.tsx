"use client";

import { useId, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowLeft, ArrowRight, ImageUp, Loader2, X } from "lucide-react";
import { SAVE_FAILED, runStaffAction } from "@/components/admin/action-toast";
import { ProductPhoto } from "@/components/admin/ProductPhoto";
import { FieldError, SectionHeader } from "@/components/admin/SettingsFields";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { LIST_FULL_ERROR, PHOTO_LIST_MAX } from "@/lib/admin/photo-list";
import type { PhotoListResult } from "@/lib/admin/photo-list";
import { compressReceipt } from "@/lib/receipt-file";

const UNREADABLE_ERROR = "That photo couldn't be read. Please use a JPG, PNG or WEBP photo.";

export type PhotoListActions = {
  add(formData: FormData): Promise<PhotoListResult>;
  remove(url: string): Promise<PhotoListResult>;
  reorder(urls: string[]): Promise<PhotoListResult>;
};

/**
 * An ordered list of up to 6 photos: the first one is the lead photo. Staff can move photos, remove
 * them (after confirming) and add more. Files are uploaded one at a time, in the order picked.
 * The actions are passed in by a client wrapper that binds the owner (a menu item, or the home page).
 */
export function PhotoListEditor({
  title,
  description,
  urls,
  firstLabel,
  actions,
}: {
  title: string;
  description: string;
  urls: string[];
  firstLabel: "Main photo" | "Shown first";
  actions: PhotoListActions;
}) {
  const router = useRouter();
  const id = useId();
  const inputRef = useRef<HTMLInputElement>(null);

  // The list shown follows the server's list whenever that changes, and takes the result of each
  // change straight away so the grid does not flicker back before the refresh lands.
  const [source, setSource] = useState(urls);
  const [shown, setShown] = useState(urls);
  if (source !== urls) {
    setSource(urls);
    setShown(urls);
  }

  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState<string | undefined>();
  const [error, setError] = useState<string | undefined>();
  const [fileErrors, setFileErrors] = useState<string[]>([]);
  const [confirmUrl, setConfirmUrl] = useState<string | null>(null);
  // Kept after the dialog closes, so its title does not change to "photo 0" during the close animation.
  const [removeNumber, setRemoveNumber] = useState(0);

  const openRemove = (url: string) => {
    setRemoveNumber(shown.indexOf(url) + 1);
    setConfirmUrl(url);
  };

  const full = shown.length >= PHOTO_LIST_MAX;

  async function addFiles(files: File[]) {
    setError(undefined);
    setFileErrors([]);
    setBusy(true);
    const failures: string[] = [];
    let count = shown.length;
    for (let i = 0; i < files.length; i++) {
      const file = files[i];
      if (count >= PHOTO_LIST_MAX) {
        failures.push(`${file.name}: ${LIST_FULL_ERROR}`);
        continue;
      }
      setStatus(`Uploading ${i + 1} of ${files.length}…`);
      let toSend: File;
      try {
        toSend = await compressReceipt(file);
      } catch {
        failures.push(`${file.name}: ${UNREADABLE_ERROR}`);
        continue;
      }
      const formData = new FormData();
      formData.set("photo", toSend);
      let result: PhotoListResult | { error: string };
      try {
        result = await actions.add(formData);
      } catch (thrown) {
        console.error(thrown);
        result = { error: SAVE_FAILED };
      }
      if ("error" in result) {
        failures.push(`${file.name}: ${result.error}`);
      } else {
        count = result.urls.length;
        setShown(result.urls);
      }
    }
    setStatus(undefined);
    setFileErrors(failures);
    setBusy(false);
    if (inputRef.current) inputRef.current.value = "";
    router.refresh();
  }

  async function move(index: number, delta: -1 | 1) {
    const target = index + delta;
    if (target < 0 || target >= shown.length) return;
    const previous = shown;
    const next = [...shown];
    [next[index], next[target]] = [next[target], next[index]];
    setError(undefined);
    setBusy(true);
    setShown(next);
    const result = await runStaffAction(() => actions.reorder(next));
    setBusy(false);
    if ("error" in result) {
      setError(result.error);
      setShown(previous);
    } else if ("urls" in result) {
      setShown(result.urls);
    }
    router.refresh();
  }

  async function confirmRemove() {
    const url = confirmUrl;
    if (!url) return;
    setConfirmUrl(null);
    setError(undefined);
    setBusy(true);
    const result = await runStaffAction(() => actions.remove(url));
    setBusy(false);
    if ("error" in result) setError(result.error);
    else if ("urls" in result) setShown(result.urls);
    router.refresh();
  }

  return (
    <section aria-labelledby={`${id}-heading`} className="rounded-xl border bg-card">
      <SectionHeader id={`${id}-heading`} title={title} description={description} />
      <div className="space-y-4 p-4 md:p-6">
        {shown.length === 0 ? <p className="text-sm text-muted-foreground">No photos yet.</p> : null}
        <ol className="grid grid-cols-2 gap-3 sm:grid-cols-3">
          {shown.map((url, index) => {
            const number = index + 1;
            return (
              <li key={url} className="space-y-2">
                <div className="relative">
                  <ProductPhoto
                    src={url}
                    name={`Photo ${number}`}
                    sizes="(min-width: 640px) 33vw, 50vw"
                    className="aspect-[4/3] w-full"
                  />
                  {index === 0 ? (
                    <span className="absolute left-2 top-2 rounded-md bg-background/90 px-2 py-0.5 text-xs font-medium">
                      {firstLabel}
                    </span>
                  ) : null}
                </div>
                <div className="flex items-center justify-between gap-1">
                  <Button
                    type="button"
                    variant="outline"
                    size="icon"
                    className="min-h-11 min-w-11"
                    aria-label={`Move photo ${number} earlier`}
                    disabled={busy || index === 0}
                    onClick={() => move(index, -1)}
                  >
                    <ArrowLeft className="size-4" aria-hidden="true" />
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    size="icon"
                    className="min-h-11 min-w-11"
                    aria-label={`Move photo ${number} later`}
                    disabled={busy || index === shown.length - 1}
                    onClick={() => move(index, 1)}
                  >
                    <ArrowRight className="size-4" aria-hidden="true" />
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    size="icon"
                    className="min-h-11 min-w-11 text-destructive hover:text-destructive"
                    aria-label={`Remove photo ${number}`}
                    disabled={busy}
                    onClick={() => openRemove(url)}
                  >
                    <X className="size-4" aria-hidden="true" />
                  </Button>
                </div>
              </li>
            );
          })}
        </ol>

        <div className="space-y-2">
          <input
            ref={inputRef}
            id={`${id}-input`}
            type="file"
            multiple
            accept="image/jpeg,image/png,image/webp,image/heic,image/heif"
            className="sr-only"
            aria-label="Choose photos to add"
            onChange={(event) => {
              const files = Array.from(event.target.files ?? []);
              if (files.length > 0) void addFiles(files);
            }}
          />
          <Button
            type="button"
            variant="outline"
            className="min-h-11 w-full gap-2 sm:w-auto"
            disabled={busy || full}
            onClick={() => inputRef.current?.click()}
          >
            Add photos
            {busy ? <Loader2 className="size-4 animate-spin" aria-hidden="true" /> : <ImageUp className="size-4" aria-hidden="true" />}
          </Button>
          {full ? <p className="text-sm text-muted-foreground">You can add up to 6 photos.</p> : null}
          <p className="text-sm text-muted-foreground" role="status" aria-live="polite">
            {status ?? ""}
          </p>
          {fileErrors.length > 0 ? (
            <ul className="space-y-1 text-sm text-destructive" role="alert">
              {fileErrors.map((message) => (
                <li key={message}>{message}</li>
              ))}
            </ul>
          ) : null}
          <FieldError id={`${id}-error`} message={error} />
        </div>
      </div>

      <Dialog open={confirmUrl !== null} onOpenChange={(open) => !open && setConfirmUrl(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Remove photo {removeNumber}?</DialogTitle>
            <DialogDescription>The photo is removed from the list and deleted. This can&rsquo;t be undone.</DialogDescription>
          </DialogHeader>
          <DialogFooter className="gap-2">
            <Button type="button" variant="outline" className="min-h-11" onClick={() => setConfirmUrl(null)}>
              Cancel
            </Button>
            <Button type="button" variant="destructive" className="min-h-11" onClick={confirmRemove}>
              Remove photo
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </section>
  );
}
