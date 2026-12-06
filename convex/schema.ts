import { defineSchema, defineTable } from "convex/server";
import { v } from "convex/values";

export default defineSchema({
  envelopeOpens: defineTable({
    openedAt: v.number(),
    userAgent: v.optional(v.string()),
    referrer: v.optional(v.string()),
  }).index("by_openedAt", ["openedAt"]),

  replies: defineTable({
    authorName: v.string(),
    message: v.string(),
    createdAt: v.number(),
  }).index("by_createdAt", ["createdAt"]),
});
