import { mutation, query } from "./_generated/server";
import { v } from "convex/values";

const MAX_MESSAGE_LENGTH = 2000;
const MAX_NAME_LENGTH = 80;

/**
 * Record an envelope open event with timestamp and optional request metadata.
 */
export const recordOpen = mutation({
  args: {
    userAgent: v.optional(v.string()),
    referrer: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const now = Date.now();
    await ctx.db.insert("envelopeOpens", {
      openedAt: now,
      userAgent: args.userAgent?.slice(0, 300),
      referrer: args.referrer?.slice(0, 300),
    });

    const allOpens = await ctx.db
      .query("envelopeOpens")
      .withIndex("by_openedAt")
      .collect();

    return {
      totalOpens: allOpens.length,
      firstOpenedAt: allOpens[0]?.openedAt ?? now,
      lastOpenedAt: now,
    };
  },
});

/**
 * Retrieve envelope open count and recent open timestamps.
 */
export const getOpenStats = query({
  args: {},
  handler: async (ctx) => {
    const opens = await ctx.db
      .query("envelopeOpens")
      .withIndex("by_openedAt")
      .order("desc")
      .collect();

    return {
      totalOpens: opens.length,
      firstOpenedAt: opens.length > 0 ? opens[opens.length - 1].openedAt : null,
      lastOpenedAt: opens.length > 0 ? opens[0].openedAt : null,
      recentOpens: opens.slice(0, 20).map((entry) => ({
        openedAt: entry.openedAt,
        referrer: entry.referrer ?? null,
      })),
    };
  },
});

/**
 * List replies written back inside the letter, in chronological order.
 */
export const listReplies = query({
  args: {},
  handler: async (ctx) => {
    const replies = await ctx.db
      .query("replies")
      .withIndex("by_createdAt")
      .order("asc")
      .collect();

    return replies.map((reply) => ({
      id: reply._id,
      authorName: reply.authorName,
      message: reply.message,
      createdAt: reply.createdAt,
    }));
  },
});

/**
 * Save a reply note written by Daniel from inside the unfolded letter.
 */
export const submitReply = mutation({
  args: {
    authorName: v.optional(v.string()),
    message: v.string(),
  },
  handler: async (ctx, args) => {
    const message = args.message.trim();
    if (!message) {
      throw new Error("Please write a short note before sending.");
    }
    if (message.length > MAX_MESSAGE_LENGTH) {
      throw new Error(`Note must be ${MAX_MESSAGE_LENGTH} characters or fewer.`);
    }

    const rawName = (args.authorName ?? "Daniel").trim();
    const authorName = (rawName || "Daniel").slice(0, MAX_NAME_LENGTH);
    const createdAt = Date.now();

    const id = await ctx.db.insert("replies", {
      authorName,
      message,
      createdAt,
    });

    return {
      id,
      authorName,
      message,
      createdAt,
    };
  },
});
