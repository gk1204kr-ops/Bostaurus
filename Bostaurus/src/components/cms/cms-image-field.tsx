"use client";

import { useState } from "react";
import { extractApiErrorMessage } from "@/lib/form-validation";

export type CmsImageSpec = {
  placement: string;
  recommendedSize: string;
  aspectRatio: string;
  formats?: string;
  tip?: string;
};

export const CMS_IMAGE_SPECS: Record<string, CmsImageSpec> = {
  logo: {
    placement: "Website top navigation bar & footer across all pages",
    recommendedSize: "400 × 120 px (or square icon 256 × 256 px)",
    aspectRatio: "Horizontal 3:1 or 1:1",
    formats: "PNG (transparent background recommended), JPG, or WebP · Max 3 MB",
    tip: "Use a clear dark-text logo on a transparent PNG so it looks sharp in the header.",
  },
  hero: {
    placement: "Main Homepage Top Hero Banner & Mobile App Welcome Spotlight",
    recommendedSize: "1600 × 700 px",
    aspectRatio: "Wide Landscape (~16:7)",
    formats: "JPG, PNG, or WebP · Max 3 MB",
    tip: "Keep main lab/product subject slightly toward the right or center so left-aligned headline text stays easy to read.",
  },
  pageBanner: {
    placement: "Full-width Header Banner at the top of this website page",
    recommendedSize: "1600 × 520 px",
    aspectRatio: "Wide Banner (~3:1)",
    formats: "JPG, PNG, or WebP · Max 3 MB",
    tip: "Avoid putting text inside the image itself — the page title and subtitle are overlaid automatically by CMS.",
  },
  promoBanner: {
    placement: "Promotional Carousel Banner on Public Website & Android App",
    recommendedSize: "1200 × 500 px",
    aspectRatio: "Wide Card (12:5)",
    formats: "JPG, PNG, or WebP · Max 3 MB",
    tip: "High-contrast clean lab/farm imagery works best; badge and CTA button are added automatically.",
  },
  card: {
    placement: "Editorial Article / Sector / Process Card Thumbnail",
    recommendedSize: "900 × 600 px",
    aspectRatio: "Landscape (3:2)",
    formats: "JPG, PNG, or WebP · Max 3 MB",
    tip: "Use bright, sharp photography with good contrast; cards crop gently to 3:2 ratio.",
  },
};

export function CmsImageField({
  label,
  name,
  value,
  onChange,
  spec,
  required,
  disabled,
  placeholder = "/images/figma/home-hero.png or https://...",
}: {
  label: string;
  name?: string;
  value: string;
  onChange: (nextUrl: string) => void;
  spec: CmsImageSpec;
  required?: boolean;
  disabled?: boolean;
  placeholder?: string;
}) {
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState("");
  const [uploadSuccess, setUploadSuccess] = useState("");

  async function handleFileSelect(file: File | undefined) {
    if (!file) return;
    setUploadError("");
    setUploadSuccess("");
    if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) {
      setUploadError("Please select a JPG, PNG, or WebP file.");
      return;
    }
    if (file.size > 3 * 1024 * 1024) {
      setUploadError("File exceeds the 3 MB upload limit. Please compress or resize it first.");
      return;
    }
    setUploading(true);
    try {
      const form = new FormData();
      form.set("image", file);
      const res = await fetch("/api/v1/admin/cms/upload", { method: "POST", body: form });
      const body = await res.json();
      if (!res.ok) throw new Error(extractApiErrorMessage(body, "Upload failed."));
      onChange(body.data.imageUrl);
      setUploadSuccess("Uploaded to Cloudinary. Remember to click Save/Publish below.");
    } catch (err) {
      setUploadError(err instanceof Error ? err.message : "Upload failed.");
    } finally {
      setUploading(false);
    }
  }

  return (
    <div className="cms-image-field full-span">
      <div className="cms-image-preview-col">
        {value ? (
          /* eslint-disable-next-line @next/next/no-img-element */
          <img className="cms-image-preview" src={value} alt={label} />
        ) : (
          <div className="cms-image-empty">No image selected</div>
        )}
      </div>
      <div className="cms-image-controls">
        <label>
          {label}
          <input
            name={name}
            required={required}
            disabled={disabled || uploading}
            maxLength={500}
            pattern="(/|https?://|data:image/).+"
            title="Upload an image or enter a valid https:// URL or /path"
            value={value}
            onChange={(e) => {
              setUploadSuccess("");
              onChange(e.target.value);
            }}
            placeholder={placeholder}
          />
        </label>

        <div className="cms-image-btn-row">
          <label className={`btn-link cms-upload-btn ${disabled || uploading ? "is-disabled" : ""}`}>
            <input
              type="file"
              accept="image/jpeg,image/png,image/webp"
              disabled={disabled || uploading}
              className="sr-only"
              onChange={(e) => {
                const file = e.currentTarget.files?.[0];
                e.currentTarget.value = "";
                void handleFileSelect(file);
              }}
            />
            {uploading ? "Uploading…" : "Upload New Image"}
          </label>
          {!required && value && (
            <button
              type="button"
              disabled={disabled || uploading}
              onClick={() => {
                setUploadSuccess("");
                onChange("");
              }}
            >
              Clear Image
            </button>
          )}
        </div>

        <div className="cms-upload-guide">
          <strong>Upload Guide:</strong> {spec.placement} ·{" "}
          <span>Recommended: {spec.recommendedSize}</span> ({spec.aspectRatio}) ·{" "}
          <span>{spec.formats ?? "JPG, PNG, or WebP · Max 3 MB"}</span>
          {spec.tip ? ` · Tip: ${spec.tip}` : ""}
        </div>

        {uploadError && <p className="cms-inline-error" role="alert">{uploadError}</p>}
        {uploadSuccess && <p className="cms-inline-success" role="status">{uploadSuccess}</p>}
      </div>
    </div>
  );
}
