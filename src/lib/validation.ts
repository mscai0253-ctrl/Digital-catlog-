import { z } from "zod";

export const CARD_DESIGNS = ["CLASSIC", "MINIMAL", "SHOWCASE", "COMPACT"] as const;
export type CardDesign = (typeof CARD_DESIGNS)[number];

export const PRODUCT_STATUSES = ["DRAFT", "PUBLISHED"] as const;
export type ProductStatus = (typeof PRODUCT_STATUSES)[number];

export const INQUIRY_STATUSES = ["NEW", "PENDING", "IN_PROGRESS", "SOLVED", "RESOLVED"] as const;
export type InquiryStatus = (typeof INQUIRY_STATUSES)[number];

export const INQUIRY_SOURCES = ["CARD", "DETAIL_PAGE", "GENERAL"] as const;
export type InquirySource = (typeof INQUIRY_SOURCES)[number];

export interface ProductSpecification {
  label: string;
  value: string;
}

export interface SocialLinks {
  instagram?: string;
  facebook?: string;
  linkedin?: string;
  youtube?: string;
  x?: string;
}

/**
 * Validates that an optional URL uses http:// or https:// only (prevents javascript: / data: XSS).
 */
export function isSafeHttpUrl(value: string): boolean {
  if (!value.trim()) return true;
  try {
    const parsed = new URL(value.trim());
    return parsed.protocol === "http:" || parsed.protocol === "https:";
  } catch {
    return false;
  }
}

const optionalSafeUrlSchema = z
  .string()
  .trim()
  .max(500)
  .refine(isSafeHttpUrl, { message: "URL must start with http:// or https://" })
  .optional()
  .default("");

export const loginSchema = z.object({
  email: z.string().trim().email("Enter a valid Login ID (email)").max(254).toLowerCase(),
  password: z.string().min(1, "Password is required").max(200),
  passkey: z.string().max(128).optional().default(""),
});

export const initialAdminSetupSchema = z.object({
  setupToken: z.string().trim().min(1, "Setup key is required").max(256),
  name: z.string().trim().min(2, "Admin name must be at least 2 characters").max(100),
  email: z.string().trim().email("Enter a valid Login ID (email)").max(254).toLowerCase(),
  password: z
    .string()
    .min(12, "Password must be at least 12 characters")
    .max(200),
  passkey: z
    .string()
    .refine((v) => v === "" || v.length >= 6, {
      message: "Passkey must be at least 6 characters (or leave blank)",
    })
    .optional()
    .default(""),
});

export const changePasswordSchema = z.object({
  currentPassword: z.string().min(1, "Current password is required").max(200),
  newPassword: z
    .string()
    .min(12, "New password must be at least 12 characters")
    .max(200),
});

export const setPasskeySchema = z.object({
  currentPassword: z.string().min(1, "Current password is required").max(200),
  passkey: z
    .string()
    .min(6, "Admin passkey must be at least 6 characters")
    .max(128),
});

export const removePasskeySchema = z.object({
  currentPassword: z.string().min(1, "Current password is required").max(200),
});

export const resetPasswordSchema = z.object({
  setupToken: z.string().trim().min(1, "Setup / Recovery key is required").max(256),
  email: z.string().trim().email("Enter a valid Login ID (email)").max(254).toLowerCase(),
  newPassword: z
    .string()
    .min(12, "New password must be at least 12 characters")
    .max(200),
  newPasskey: z
    .string()
    .refine((v) => v === "" || v.length >= 6, {
      message: "New passkey must be at least 6 characters (or leave blank)",
    })
    .optional()
    .default(""),
});

export const deleteAccountSchema = z.object({
  currentPassword: z.string().min(1, "Current password is required").max(200),
  currentPasskey: z.string().max(128).optional().default(""),
  confirmText: z.string().trim(),
});

export const socialLinksSchema = z.object({
  instagram: optionalSafeUrlSchema,
  facebook: optionalSafeUrlSchema,
  linkedin: optionalSafeUrlSchema,
  youtube: optionalSafeUrlSchema,
  x: optionalSafeUrlSchema,
});

export const businessProfileSchema = z.object({
  businessName: z.string().trim().min(2, "Business name is required").max(120),
  tagline: z.string().trim().max(200).optional().default(""),
  description: z.string().trim().min(5, "Description must be at least 5 characters").max(2500),
  email: z
    .string()
    .trim()
    .max(254)
    .refine((v) => v === "" || z.string().email().safeParse(v).success, {
      message: "Enter a valid business email address",
    })
    .optional()
    .default(""),
  phone: z
    .string()
    .trim()
    .max(40)
    .refine((v) => v === "" || /^[+\d\s().-]{6,30}$/.test(v), {
      message: "Enter a valid phone number",
    })
    .optional()
    .default(""),
  whatsapp: z
    .string()
    .trim()
    .max(40)
    .refine((v) => v === "" || /^[+\d\s().-]{6,30}$/.test(v), {
      message: "Enter a valid WhatsApp number",
    })
    .optional()
    .default(""),
  address: z.string().trim().max(300).optional().default(""),
  city: z.string().trim().max(100).optional().default(""),
  state: z.string().trim().max(100).optional().default(""),
  country: z.string().trim().max(100).optional().default(""),
  website: optionalSafeUrlSchema,
  businessHours: z.string().trim().max(300).optional().default(""),
  socialLinks: socialLinksSchema.optional().default({}),
});

export const cardDesignSchema = z.object({
  activeCardDesign: z.enum(CARD_DESIGNS),
});

export const categorySchema = z.object({
  name: z.string().trim().min(2, "Category name is required").max(80),
  description: z.string().trim().max(400).optional().default(""),
  sortOrder: z.number().int().min(0).max(9999).optional().default(0),
});

export const specificationSchema = z.object({
  label: z.string().trim().min(1, "Attribute label is required").max(80),
  value: z.string().trim().min(1, "Attribute value is required").max(240),
});

export const productSchema = z.object({
  name: z.string().trim().min(2, "Product name is required").max(160),
  slug: z
    .string()
    .trim()
    .max(180)
    .regex(/^[a-z0-9-]*$/, "Slug may only contain lowercase letters, numbers, and hyphens")
    .optional()
    .default(""),
  sku: z.string().trim().max(80).optional().default(""),
  shortDescription: z.string().trim().max(320).optional().default(""),
  description: z.string().trim().min(10, "Product description must be at least 10 characters").max(8000),
  categoryId: z.string().trim().max(64).nullable().optional(),
  priceLabel: z.string().trim().max(80).optional().default(""),
  specifications: z.array(specificationSchema).max(40).optional().default([]),
  status: z.enum(PRODUCT_STATUSES).optional().default("DRAFT"),
  isFeatured: z.boolean().optional().default(false),
});

export const reorderImagesSchema = z.object({
  imageIds: z.array(z.string().min(1)).min(1).max(30),
  primaryImageId: z.string().min(1).optional(),
});

export const inquirySubmissionSchema = z.object({
  productId: z.string().trim().max(64).nullable().optional(),
  visitorName: z.string().trim().min(2, "Please enter your name").max(100),
  mobileNumber: z
    .string()
    .trim()
    .min(7, "Enter a valid mobile number")
    .max(25, "Mobile number is too long")
    .refine(
      (val) => {
        const digits = val.replace(/\D/g, "");
        return digits.length >= 7 && digits.length <= 15 && /^[+\d\s().-]+$/.test(val);
      },
      { message: "Mobile number must contain 7 to 15 digits" }
    ),
  place: z.string().trim().min(2, "Please enter your city or place").max(120),
  message: z.string().trim().min(5, "Please describe your inquiry").max(2000),
  source: z.enum(INQUIRY_SOURCES).optional().default("CARD"),
  // Honeypot anti-bot field: must remain empty
  companyFax: z.string().max(100).optional().default(""),
  // Client render timestamp to deter instant automated bots
  formLoadedAt: z.number().optional(),
});

export const inquiryUpdateSchema = z.object({
  status: z.enum(INQUIRY_STATUSES),
});

export const inquiryNoteSchema = z.object({
  note: z.string().trim().min(1, "Note cannot be empty").max(2000),
});

export function slugify(input: string): string {
  return input
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 120);
}

export function parseSpecifications(jsonStr: string | null | undefined): ProductSpecification[] {
  if (!jsonStr) return [];
  try {
    const parsed = JSON.parse(jsonStr);
    const result = z.array(specificationSchema).safeParse(parsed);
    return result.success ? result.data : [];
  } catch {
    return [];
  }
}

export function parseSocialLinks(jsonStr: string | null | undefined): SocialLinks {
  if (!jsonStr) return {};
  try {
    const parsed = JSON.parse(jsonStr);
    const result = socialLinksSchema.safeParse(parsed);
    return result.success ? result.data : {};
  } catch {
    return {};
  }
}

export function sanitizeTelHref(phone: string): string {
  const cleaned = phone.replace(/[^\d+]/g, "");
  return cleaned ? `tel:${cleaned}` : "";
}
