import prisma from "@/lib/prisma";
import { getPrivateUrl, uploadToS3 } from "@/lib/s3";
import { ApiError } from "@/lib/apiError";

const MAX_VIDEO_BYTES = 2 * 1024 * 1024;
const IMAGE_TYPES = new Set(["image/jpeg", "image/png", "image/webp", "image/gif"]);
const VIDEO_TYPES = new Set(["video/mp4", "video/webm", "video/ogg"]);

function getFileExtension(fileName = "") {
  const ext = fileName.split(".").pop();
  return ext && ext !== fileName ? ext.toLowerCase() : "bin";
}

async function uploadReviewMedia({ file, userId, productId }) {
  if (!file || file.size === 0) return { mediaKey: null, mediaType: null };

  const contentType = file.type || "application/octet-stream";
  const isImage = IMAGE_TYPES.has(contentType);
  const isVideo = VIDEO_TYPES.has(contentType);

  if (!isImage && !isVideo) {
    throw new ApiError("Please upload an image or video file.", 400, "INVALID_MEDIA");
  }
  if (isVideo && file.size > MAX_VIDEO_BYTES) {
    throw new ApiError("Video file must be 2MB or smaller.", 400, "INVALID_MEDIA");
  }

  const key = `reviews/${productId}/${userId}/${Date.now()}-${Math.random()
    .toString(36)
    .slice(2, 8)}.${getFileExtension(file.name)}`;

  await uploadToS3({
    key,
    body: Buffer.from(await file.arrayBuffer()),
    contentType,
  });

  return { mediaKey: key, mediaType: isImage ? "IMAGE" : "VIDEO" };
}

export async function createProductReview({
  userId,
  productId,
  orderItemId,
  rating,
  comment,
  mediaFile = null,
} = {}) {
  const cleanProductId = String(productId || "");
  const cleanOrderItemId = String(orderItemId || "");
  const score = Number(rating || 0);
  const text = String(comment || "").trim();

  if (!cleanProductId || !cleanOrderItemId) {
    throw new ApiError("Review product or order item is missing.", 400, "VALIDATION_ERROR");
  }
  if (!Number.isInteger(score) || score < 1 || score > 5) {
    throw new ApiError("Please select a rating from 1 to 5.", 400, "VALIDATION_ERROR");
  }
  if (!text) {
    throw new ApiError("Please write your review.", 400, "VALIDATION_ERROR");
  }

  const orderItem = await prisma.orderItem.findFirst({
    where: {
      id: cleanOrderItemId,
      productId: cleanProductId,
      order: { userId, status: "COMPLETED" },
    },
    select: { id: true, productId: true },
  });

  if (!orderItem) {
    throw new ApiError(
      "Only completed purchased items can be reviewed.",
      403,
      "NOT_REVIEWABLE"
    );
  }

  const product = await prisma.product.findUnique({
    where: { id: cleanProductId },
    select: { id: true, productId: true },
  });

  if (!product) {
    throw new ApiError("Product not found.", 404, "NOT_FOUND");
  }

  const media = await uploadReviewMedia({ file: mediaFile, userId, productId: cleanProductId });
  const mediaData = media.mediaKey
    ? { mediaKey: media.mediaKey, mediaType: media.mediaType }
    : {};

  const review = await prisma.productReview.upsert({
    where: { orderItemId: cleanOrderItemId },
    update: { rating: score, comment: text, ...mediaData },
    create: {
      productId: cleanProductId,
      userId,
      orderItemId: cleanOrderItemId,
      rating: score,
      comment: text,
      ...mediaData,
    },
    select: {
      id: true,
      rating: true,
      comment: true,
      mediaKey: true,
      mediaType: true,
      createdAt: true,
      updatedAt: true,
    },
  });

  return {
    publicProductId: product.productId,
    review: {
      ...review,
      mediaUrl: review.mediaKey
        ? await getPrivateUrl(review.mediaKey, 3600)
        : null,
      createdAt: review.createdAt.toISOString(),
      updatedAt: review.updatedAt.toISOString(),
    },
  };
}
