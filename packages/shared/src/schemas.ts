import { z } from "zod";

export const businessOnboardingSchema = z.object({
  name: z.string().min(2).max(200),
  businessType: z.enum([
    "retail", "dealer", "distributor", "manufacturer",
    "construction_materials", "fmcg", "hardware", "service", "contractor", "other",
  ]),
  gstNumber: z.string().optional(),
  pan: z.string().optional(),
  address: z.string().optional(),
  phone: z.string().min(10).max(15),
  email: z.string().email().optional(),
  currency: z.string().default("INR"),
  language: z.enum([
    "en", "hi", "as", "bn", "ta", "te", "mr", "gu", "kn", "ml", "pa", "or",
  ]).default("en"),
});

export const transactionInputSchema = z.object({
  businessId: z.string().uuid(),
  channel: z.enum(["voice", "chat", "whatsapp", "image", "pdf"]),
  content: z.string().min(1),
  language: z.string().default("en"),
  attachments: z.array(z.object({
    url: z.string().url(),
    mimeType: z.string(),
  })).optional(),
});

export const purchaseItemSchema = z.object({
  description: z.string(),
  productId: z.string().uuid().optional(),
  quantity: z.number().positive(),
  unit: z.string(),
  unitPrice: z.number().nonnegative(),
  gstRate: z.number().min(0).max(100).default(0),
});

export const purchaseSchema = z.object({
  businessId: z.string().uuid(),
  vendorId: z.string().uuid().optional(),
  vendorName: z.string().optional(),
  invoiceNumber: z.string().optional(),
  invoiceDate: z.string().optional(),
  items: z.array(purchaseItemSchema).min(1),
  transportCharges: z.number().nonnegative().default(0),
  loadingCharges: z.number().nonnegative().default(0),
  discountAmount: z.number().nonnegative().default(0),
  notes: z.string().optional(),
});

export const chatMessageSchema = z.object({
  conversationId: z.string().uuid().optional(),
  businessId: z.string().uuid(),
  message: z.string().min(1),
  language: z.string().default("auto"),
  detectedLanguage: z.string().optional(),
  channel: z.enum(["voice", "chat", "whatsapp", "image", "pdf"]).optional(),
  history: z
    .array(
      z.object({
        role: z.enum(["user", "assistant"]),
        content: z.string().min(1),
      }),
    )
    .max(20)
    .optional(),
});

export type BusinessOnboarding = z.infer<typeof businessOnboardingSchema>;
export type TransactionInput = z.infer<typeof transactionInputSchema>;
export type PurchaseInput = z.infer<typeof purchaseSchema>;
export type ChatMessageInput = z.infer<typeof chatMessageSchema>;
