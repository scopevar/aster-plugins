import { z } from "zod";

export const pluginId = z.string().regex(/^[a-z][a-z0-9-]{0,30}$/);
const version = z.string().regex(/^(0|[1-9]\d{0,5})(\.(0|[1-9]\d{0,5})){2}$/);
const label = z
  .string()
  .min(1)
  .regex(/^[^\p{Cc}\p{Cf}]+$/u);
const field = z.string().regex(/^[a-z][a-z0-9_]{0,39}$/);
const path = z
  .string()
  .max(150)
  .regex(/^\/[a-zA-Z0-9_-]+(?:\/[a-zA-Z0-9_-]+)*\/?$/);
const base = z.strictObject({
  sdk: z.literal(1),
  id: pluginId,
  version,
  name: label.max(40),
  description: label.max(120),
});
// A provider selects host protocols. Manifests cannot supply URLs, headers,
// credentials or arbitrary environment variable names.
export const providerPluginSchema = base
  .extend({
    sdk: z.literal(2),
    kind: z.literal("provider"),
    id: pluginId.refine(
      (id) => !["api-key", "chatgpt", "newapi", "sub2api"].includes(id),
    ),
    group: z.enum(["模型厂商", "第三方平台", "本地模型"]),
    api: z.enum([
      "native",
      "openai-completions",
      "openai-responses",
      "anthropic-messages",
      "google-generative-ai",
      "systemone",
    ]),
    modelHint: label.max(160),
    exampleModel: label.max(160).optional(),
    decisionModel: label.max(160).optional(),
  })
  .refine((p) => p.api !== "systemone" || !!p.decisionModel);
export type ProviderPlugin = z.infer<typeof providerPluginSchema>;

export const pluginSchema = z.discriminatedUnion("kind", [
  providerPluginSchema,
  base.extend({
    kind: z.literal("key"),
    id: z.literal("api-key"),
    api: z.enum([
      "openai-completions",
      "openai-responses",
      "anthropic-messages",
    ]),
  }),
  base.extend({
    kind: z.literal("oauth"),
    id: z.literal("chatgpt"),
    provider: z.literal("openai"),
    catalog: z.strictObject({ id: field, name: field, visibility: field }),
  }),
  base.extend({
    kind: z.literal("gateway"),
    id: pluginId.refine((id) => !["api-key", "chatgpt"].includes(id)),
    login: path,
    account: z.enum(["email", "username"]),
    success: z.enum(["success", "code"]),
    userHeader: z.literal("New-Api-User").optional(),
    profile: path.optional(),
    balance: z.enum(["quota", "balance"]),
    groups: z.strictObject({
      path,
      shape: z.enum(["map", "list"]),
      rate: field,
      rates: path.optional(),
    }),
    create: z.discriminatedUnion("mode", [
      z.strictObject({ mode: z.literal("direct"), path }),
      z.strictObject({
        mode: z.literal("lookup"),
        path: path.refine((p) => p.endsWith("/")),
        search: path,
        suffix: path,
        prefix: z.string().regex(/^[a-z0-9-]{0,10}$/),
      }),
    ]),
  }),
]);
export type ConnectionPlugin = z.infer<typeof pluginSchema>;

export const listingSchema = base.pick({
  id: true,
  name: true,
  description: true,
  version: true,
});
export const registrySchema = z.strictObject({
  sdk: z.union([z.literal(1), z.literal(2)]),
  tag: z.string().regex(/^plugins-[0-9]{1,18}$/),
  plugins: z
    .array(listingSchema.extend({ sha256: z.string().regex(/^[a-f0-9]{64}$/) }))
    .min(1)
    .max(64)
    .refine(
      (items) => new Set(items.map((item) => item.id)).size === items.length,
    ),
});
