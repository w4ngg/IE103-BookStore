import mongoose from 'mongoose';
import Book from '../models/Book';
import BookClickHistory from '../models/BookClickHistory';
import Category from '../models/Category';
import { applyFlashSale } from '../utils/flashSaleHelper';

const RECENT_HISTORY_LIMIT = 20;
const DISTINCT_CLICK_LIMIT = 5;

type RecommendationSource =
  | 'history'
  | 'history_preferences'
  | 'preferences'
  | 'default';

interface RecommendationIdentity {
  userId?: mongoose.Types.ObjectId;
  sessionToken?: string;
  preferences?: unknown[];
}

interface RecommendationOptions extends RecommendationIdentity {
  page: number;
  limit: number;
}

interface CategoryData {
  _id: mongoose.Types.ObjectId;
  parentId?: mongoose.Types.ObjectId | null;
}

function addCategoryScore(scores: Map<string, number>, categoryId: string, score: number) {
  scores.set(categoryId, (scores.get(categoryId) || 0) + score);
}

function getDescendantIds(
  categoryId: string,
  childrenByParent: Map<string, string[]>
): string[] {
  const descendants: string[] = [];
  const stack = [...(childrenByParent.get(categoryId) || [])];

  while (stack.length > 0) {
    const childId = stack.pop()!;
    descendants.push(childId);
    stack.push(...(childrenByParent.get(childId) || []));
  }

  return descendants;
}

export async function getBookRecommendations({
  userId,
  sessionToken,
  preferences,
  page,
  limit,
}: RecommendationOptions) {
  const historyConditions: Record<string, unknown>[] = [];

  if (userId) {
    historyConditions.push({ userId });
  }

  if (sessionToken) {
    historyConditions.push({ sessionToken, userId: null });
  }

  const historyQuery =
    historyConditions.length === 0
      ? null
      : historyConditions.length === 1
        ? historyConditions[0]
        : { $or: historyConditions };

  const [allCategories, history] = await Promise.all([
    Category.find({ isActive: true })
      .select('_id parentId')
      .lean<CategoryData[]>(),
    historyQuery
      ? BookClickHistory.find(historyQuery)
          .sort({ clickedAt: -1 })
          .limit(RECENT_HISTORY_LIMIT)
          .populate({
            path: 'bookId',
            match: { isActive: true },
            select: '_id categoryId',
          })
          .lean()
      : Promise.resolve([]),
  ]);

  const activeCategoryIds = new Set(
    allCategories.map(category => category._id.toString())
  );
  const childrenByParent = new Map<string, string[]>();

  for (const category of allCategories) {
    const parentId = category.parentId?.toString();
    if (!parentId) continue;

    const children = childrenByParent.get(parentId) || [];
    children.push(category._id.toString());
    childrenByParent.set(parentId, children);
  }

  const clickedBookIds: mongoose.Types.ObjectId[] = [];
  const clickedBookIdSet = new Set<string>();
  const interestScores = new Map<string, number>();

  for (const historyItem of history as any[]) {
    const clickedBook = historyItem.bookId;
    if (!clickedBook?._id || !clickedBook.categoryId) continue;

    const bookId = clickedBook._id.toString();
    const categoryId = clickedBook.categoryId.toString();
    if (
      clickedBookIdSet.has(bookId) ||
      !activeCategoryIds.has(categoryId) ||
      clickedBookIds.length >= DISTINCT_CLICK_LIMIT
    ) {
      continue;
    }

    clickedBookIdSet.add(bookId);
    clickedBookIds.push(clickedBook._id);
    addCategoryScore(
      interestScores,
      categoryId,
      DISTINCT_CLICK_LIMIT - clickedBookIds.length + 1
    );
  }

  let hasPreferences = false;
  if (Array.isArray(preferences)) {
    for (const preference of preferences) {
      const categoryId = preference?.toString();
      if (!categoryId || !activeCategoryIds.has(categoryId)) continue;

      addCategoryScore(interestScores, categoryId, 2);
      hasPreferences = true;
    }
  }

  const rankedInterests = [...interestScores.entries()]
    .sort(([, leftScore], [, rightScore]) => rightScore - leftScore);
  const categoryAssignments = new Map<
    string,
    { bucket: number; score: number }
  >();

  rankedInterests.forEach(([interestCategoryId, score], bucket) => {
    const relatedCategoryIds = [
      interestCategoryId,
      ...getDescendantIds(interestCategoryId, childrenByParent),
    ];

    for (const categoryId of relatedCategoryIds) {
      const current = categoryAssignments.get(categoryId);
      if (!current || score > current.score) {
        categoryAssignments.set(categoryId, { bucket, score });
      }
    }
  });

  const hasHistory = clickedBookIds.length > 0;
  const source: RecommendationSource = hasHistory
    ? hasPreferences
      ? 'history_preferences'
      : 'history'
    : hasPreferences
      ? 'preferences'
      : 'default';
  const title =
    source === 'default'
      ? 'Gợi ý sách bạn có thể thích'
      : 'Sách dành riêng cho bạn';

  const categoryBranches = [...categoryAssignments.entries()].map(
    ([categoryId, assignment]) => ({
      categoryId: new mongoose.Types.ObjectId(categoryId),
      ...assignment,
    })
  );
  const skip = (page - 1) * limit;
  const match: Record<string, unknown> = {
    isActive: true,
  };

  if (clickedBookIds.length > 0) {
    match._id = { $nin: clickedBookIds };
  }

  const pipeline: any[] = [
    { $match: match },
    {
      $set: {
        recommendationTier:
          categoryBranches.length > 0
            ? {
                $cond: [
                  {
                    $in: [
                      '$categoryId',
                      categoryBranches.map(branch => branch.categoryId),
                    ],
                  },
                  0,
                  1,
                ],
              }
            : 0,
        recommendationBucket: {
          ...(categoryBranches.length > 0
            ? {
                $switch: {
                  branches: categoryBranches.map(branch => ({
                    case: { $eq: ['$categoryId', branch.categoryId] },
                    then: branch.bucket,
                  })),
                  default: categoryBranches.length,
                },
              }
            : { $literal: 0 }),
        },
        recommendationScore: {
          ...(categoryBranches.length > 0
            ? {
                $switch: {
                  branches: categoryBranches.map(branch => ({
                    case: { $eq: ['$categoryId', branch.categoryId] },
                    then: branch.score,
                  })),
                  default: 0,
                },
              }
            : { $literal: 0 }),
        },
        recommendationPopularityScore: {
          $add: [
            {
              $multiply: [
                { $ifNull: ['$soldQuantity', 0] },
                1000000000,
              ],
            },
            {
              $multiply: [
                { $ifNull: ['$avgRating', 0] },
                1000000,
              ],
            },
            { $ifNull: ['$reviewCount', 0] },
          ],
        },
      },
    },
    {
      $setWindowFields: {
        // Rank each concrete category independently so the final sort can
        // interleave categories instead of letting one interest fill the page.
        partitionBy: '$categoryId',
        sortBy: { recommendationPopularityScore: -1 },
        output: {
          recommendationBucketRank: { $documentNumber: {} },
        },
      },
    },
    {
      $sort: {
        recommendationBucketRank: 1,
        recommendationTier: 1,
        recommendationScore: -1,
        soldQuantity: -1,
        avgRating: -1,
        reviewCount: -1,
        _id: 1,
      },
    },
    {
      $facet: {
        books: [
          { $skip: skip },
          { $limit: limit },
          {
            $project: {
              title: 1,
              slug: 1,
              author: 1,
              categoryId: 1,
              coverImageUrl: 1,
              listPrice: 1,
              finalPrice: 1,
              discountPercent: 1,
              stockQuantity: 1,
              soldQuantity: 1,
              avgRating: 1,
              reviewCount: 1,
              releaseDate: 1,
            },
          },
        ],
        metadata: [{ $count: 'total' }],
      },
    },
  ];

  const [result] = await Book.aggregate(pipeline).allowDiskUse(true);
  const books = await applyFlashSale(result?.books || []);
  const total = result?.metadata?.[0]?.total || 0;

  return {
    source,
    title,
    books,
    pagination: {
      page,
      limit,
      total,
      totalPages: Math.ceil(total / limit),
    },
  };
}
