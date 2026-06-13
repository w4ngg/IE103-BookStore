/*
 * Apply Bookstore collection validators and indexes.
 *
 * Run:
 *   mongosh "$MONGODB_URI" --file database/mongosh/apply-integrity.mongosh.js
 *
 * The connection URI must select the application database.
 * Existing documents are not rewritten. New writes and updates are enforced.
 */

const databaseName = db.getName();
const forbiddenDatabases = new Set(["admin", "config", "local"]);

if (forbiddenDatabases.has(databaseName)) {
  throw new Error(
    `Refusing to apply application validators to database "${databaseName}". ` +
    "Connect with a URI that selects the Bookstore database."
  );
}

const numberType = "number";
const nullableNumber = [numberType, "null"];
const nullableString = ["string", "null"];
const nullableObjectId = ["objectId", "null"];

function collectionExists(name) {
  return db.getCollectionInfos({ name }).length === 1;
}

function applyValidator(name, validator) {
  if (!collectionExists(name)) {
    db.createCollection(name, {
      validator,
      validationLevel: "strict",
      validationAction: "error"
    });
    print(`Created collection and validator: ${name}`);
    return;
  }

  const result = db.runCommand({
    collMod: name,
    validator,
    validationLevel: "strict",
    validationAction: "error"
  });

  if (!result.ok) {
    printjson(result);
    throw new Error(`Failed to apply validator to ${name}`);
  }

  print(`Applied validator: ${name}`);
}

function createIndex(name, keys, options = {}) {
  try {
    const indexName = db.getCollection(name).createIndex(keys, options);
    print(`Ensured index: ${name}.${indexName}`);
  } catch (error) {
    print(`Failed index on ${name}: ${JSON.stringify(keys)}`);
    print(error);
    throw error;
  }
}

function assertNoDuplicateGroups(name, pipeline, ruleName) {
  const duplicate = db.getCollection(name).aggregate([
    ...pipeline,
    { $limit: 1 }
  ]).toArray();

  if (duplicate.length > 0) {
    print(`Duplicate data blocks rule "${ruleName}" on ${name}:`);
    printjson(duplicate[0]);
    throw new Error(`Clean duplicate data before applying ${ruleName}`);
  }
}

const validators = {
  users: {
    $jsonSchema: {
      bsonType: "object",
      title: "Bookstore user",
      required: [
        "phone", "passwordHash", "role", "isActive",
        "membershipPoints", "membershipTier", "preferences"
      ],
      properties: {
        phone: {
          bsonType: "string",
          pattern: "^0[35789][0-9]{8}$",
          description: "Vietnamese mobile phone number"
        },
        passwordHash: { bsonType: "string", minLength: 1 },
        fullName: { bsonType: nullableString },
        email: {
          bsonType: nullableString,
          pattern: "^[^\\s@]+@[^\\s@]+\\.[^\\s@]+$"
        },
        avatarUrl: { bsonType: nullableString },
        role: { enum: ["user", "admin", "super_admin"] },
        isActive: { bsonType: "bool" },
        membershipPoints: { bsonType: numberType, minimum: 0 },
        membershipTier: {
          enum: ["than_thiet", "bac", "vang", "kim_cuong"]
        },
        preferences: {
          bsonType: "array",
          maxItems: 5,
          uniqueItems: true,
          items: {
            bsonType: "string",
            pattern: "^[a-fA-F0-9]{24}$"
          }
        },
        refreshToken: { bsonType: nullableString }
      }
    }
  },

  addresses: {
    $jsonSchema: {
      bsonType: "object",
      title: "Saved delivery address",
      required: [
        "userId", "recipientName", "phone", "province",
        "district", "ward", "streetAddress", "isDefault"
      ],
      properties: {
        userId: { bsonType: "objectId" },
        label: { bsonType: nullableString },
        recipientName: { bsonType: "string", minLength: 1 },
        phone: {
          bsonType: "string",
          pattern: "^0[35789][0-9]{8}$"
        },
        province: { bsonType: "string", minLength: 1 },
        district: { bsonType: "string", minLength: 1 },
        ward: { bsonType: "string", minLength: 1 },
        streetAddress: { bsonType: "string", minLength: 1 },
        isDefault: { bsonType: "bool" }
      }
    }
  },

  guestsessions: {
    $jsonSchema: {
      bsonType: "object",
      title: "Guest session",
      required: ["sessionToken", "expiresAt"],
      properties: {
        sessionToken: { bsonType: "string", minLength: 12 },
        phone: { bsonType: nullableString },
        email: { bsonType: nullableString },
        fullName: { bsonType: nullableString },
        address: { bsonType: nullableString },
        expiresAt: { bsonType: "date" }
      }
    }
  },

  carts: {
    $and: [
      {
        $jsonSchema: {
          bsonType: "object",
          title: "Shopping cart",
          required: ["items"],
          properties: {
            userId: { bsonType: nullableObjectId },
            sessionToken: { bsonType: nullableString },
            items: {
              bsonType: "array",
              items: {
                bsonType: "object",
                required: ["bookId", "quantity", "addedAt"],
                properties: {
                  bookId: { bsonType: "objectId" },
                  quantity: { bsonType: numberType, minimum: 1 },
                  addedAt: { bsonType: "date" }
                }
              }
            }
          }
        }
      },
      {
        $expr: {
          $eq: [
            { $size: "$items" },
            {
              $size: {
                $setUnion: [
                  {
                    $map: {
                      input: "$items",
                      as: "item",
                      in: "$$item.bookId"
                    }
                  },
                  []
                ]
              }
            }
          ]
        }
      },
      {
        $nor: [
          {
            userId: { $type: "objectId" },
            sessionToken: { $type: "string" }
          }
        ]
      }
    ]
  },

  bookclickhistories: {
    $and: [
      {
        $jsonSchema: {
          bsonType: "object",
          title: "Book click history",
          required: ["bookId", "clickedAt"],
          properties: {
            userId: { bsonType: nullableObjectId },
            sessionToken: { bsonType: nullableString },
            bookId: { bsonType: "objectId" },
            clickedAt: { bsonType: "date" }
          }
        }
      },
      {
        $expr: {
          $or: [
            { $eq: [{ $type: "$userId" }, "objectId"] },
            { $eq: [{ $type: "$sessionToken" }, "string"] }
          ]
        }
      },
      {
        $nor: [
          {
            userId: { $type: "objectId" },
            sessionToken: { $type: "string" }
          }
        ]
      }
    ]
  },

  books: {
    $and: [
      {
        $jsonSchema: {
          bsonType: "object",
          title: "Book catalog item",
          required: [
            "title", "slug", "categoryId", "isbn", "costPrice",
            "listPrice", "discountPercent", "stockQuantity",
            "soldQuantity", "isActive", "isFeatured",
            "avgRating", "reviewCount"
          ],
          properties: {
            title: { bsonType: "string", minLength: 1 },
            slug: {
              bsonType: "string",
              minLength: 1,
              pattern: "^[a-z0-9]+(?:-[a-z0-9]+)*$"
            },
            categoryId: { bsonType: "objectId" },
            isbn: { bsonType: "string", minLength: 1 },
            pages: { bsonType: nullableNumber, minimum: 1 },
            weightGrams: { bsonType: nullableNumber, minimum: 0 },
            costPrice: { bsonType: numberType, minimum: 0 },
            listPrice: { bsonType: numberType, minimum: 0 },
            discountPercent: {
              bsonType: numberType,
              minimum: 0,
              maximum: 100
            },
            finalPrice: { bsonType: nullableNumber, minimum: 0 },
            stockQuantity: { bsonType: numberType, minimum: 0 },
            soldQuantity: { bsonType: numberType, minimum: 0 },
            isActive: { bsonType: "bool" },
            isFeatured: { bsonType: "bool" },
            avgRating: {
              bsonType: numberType,
              minimum: 0,
              maximum: 5
            },
            reviewCount: { bsonType: numberType, minimum: 0 },
            images: {
              bsonType: "array",
              items: { bsonType: "string" }
            }
          }
        }
      },
      {
        $expr: {
          $or: [
            { $in: [{ $type: "$finalPrice" }, ["missing", "null"]] },
            { $lte: ["$finalPrice", "$listPrice"] }
          ]
        }
      }
    ]
  },

  categories: {
    $jsonSchema: {
      bsonType: "object",
      title: "Book category",
      required: [
        "name", "slug", "parentId", "level",
        "sortOrder", "isActive"
      ],
      properties: {
        name: { bsonType: "string", minLength: 1 },
        slug: {
          bsonType: "string",
          minLength: 1,
          pattern: "^[a-z0-9]+(?:-[a-z0-9]+)*$"
        },
        parentId: { bsonType: nullableObjectId },
        level: { bsonType: numberType, minimum: 0 },
        sortOrder: { bsonType: numberType },
        isActive: { bsonType: "bool" }
      }
    }
  },

  reviews: {
    $jsonSchema: {
      bsonType: "object",
      title: "Book review",
      required: [
        "bookId", "userId", "rating", "images",
        "helpfulCount", "isVerifiedPurchase", "isApproved"
      ],
      properties: {
        bookId: { bsonType: "objectId" },
        userId: { bsonType: "objectId" },
        rating: {
          bsonType: numberType,
          minimum: 1,
          maximum: 5
        },
        images: {
          bsonType: "array",
          items: { bsonType: "string" }
        },
        helpfulCount: { bsonType: numberType, minimum: 0 },
        isVerifiedPurchase: { bsonType: "bool" },
        isApproved: { bsonType: "bool" }
      }
    }
  },

  dealhotitems: {
    $jsonSchema: {
      bsonType: "object",
      title: "Deal Hot item",
      required: ["bookId", "displayOrder", "isActive", "addedAt"],
      properties: {
        bookId: { bsonType: "objectId" },
        displayOrder: { bsonType: numberType },
        isActive: { bsonType: "bool" },
        addedBy: { bsonType: nullableObjectId },
        addedAt: { bsonType: "date" }
      }
    }
  },

  flashsales: {
    $and: [
      {
        $jsonSchema: {
          bsonType: "object",
          title: "Flash sale",
          required: ["title", "startTime", "endTime", "isActive", "items"],
          properties: {
            title: { bsonType: "string", minLength: 1 },
            startTime: { bsonType: "date" },
            endTime: { bsonType: "date" },
            isActive: { bsonType: "bool" },
            createdBy: { bsonType: nullableObjectId },
            items: {
              bsonType: "array",
              minItems: 1,
              items: {
                bsonType: "object",
                required: ["bookId", "salePrice", "soldCount", "sortOrder"],
                properties: {
                  bookId: { bsonType: "objectId" },
                  salePrice: { bsonType: numberType, minimum: 0 },
                  discountPercent: {
                    bsonType: nullableNumber,
                    minimum: 0,
                    maximum: 100
                  },
                  quantityLimit: {
                    bsonType: nullableNumber,
                    minimum: 1
                  },
                  soldCount: { bsonType: numberType, minimum: 0 },
                  sortOrder: { bsonType: numberType }
                }
              }
            }
          }
        }
      },
      { $expr: { $lt: ["$startTime", "$endTime"] } },
      {
        $expr: {
          $eq: [
            { $size: "$items" },
            {
              $size: {
                $setUnion: [
                  {
                    $map: {
                      input: "$items",
                      as: "item",
                      in: "$$item.bookId"
                    }
                  },
                  []
                ]
              }
            }
          ]
        }
      },
      {
        $expr: {
          $allElementsTrue: {
            $map: {
              input: "$items",
              as: "item",
              in: {
                $or: [
                  {
                    $in: [
                      { $type: "$$item.quantityLimit" },
                      ["missing", "null"]
                    ]
                  },
                  {
                    $lte: [
                      { $ifNull: ["$$item.soldCount", 0] },
                      "$$item.quantityLimit"
                    ]
                  }
                ]
              }
            }
          }
        }
      }
    ]
  },

  orders: {
    $and: [
      {
        $jsonSchema: {
          bsonType: "object",
          title: "Customer order",
          required: [
            "orderCode", "recipientName", "recipientPhone",
            "recipientAddress", "subtotal", "productDiscount",
            "membershipDiscount", "shippingFee", "shippingDiscount",
            "totalAmount", "paymentMethod", "walletBonusUsed",
            "walletPrincipalUsed", "paymentStatus", "status",
            "deliveryAttempt", "pointsEarned", "items", "statusHistory"
          ],
          properties: {
            orderCode: { bsonType: "string", minLength: 1 },
            userId: { bsonType: nullableObjectId },
            sessionToken: { bsonType: nullableString },
            recipientName: { bsonType: "string", minLength: 1 },
            recipientPhone: {
              bsonType: "string",
              pattern: "^0[35789][0-9]{8}$"
            },
            recipientEmail: { bsonType: nullableString },
            recipientAddress: { bsonType: "string", minLength: 1 },
            subtotal: { bsonType: numberType, minimum: 0 },
            productDiscount: { bsonType: numberType, minimum: 0 },
            membershipDiscount: { bsonType: numberType, minimum: 0 },
            shippingFee: { bsonType: numberType, minimum: 0 },
            shippingDiscount: { bsonType: numberType, minimum: 0 },
            totalAmount: { bsonType: numberType, minimum: 0 },
            productVoucherId: { bsonType: nullableObjectId },
            shippingVoucherId: { bsonType: nullableObjectId },
            paymentMethod: { enum: ["cod", "vnpay", "wallet"] },
            walletBonusUsed: { bsonType: numberType, minimum: 0 },
            walletPrincipalUsed: { bsonType: numberType, minimum: 0 },
            paymentStatus: {
              enum: ["pending", "paid", "refunded", "failed"]
            },
            status: {
              enum: [
                "pending", "prepare_to_deliver", "delivering",
                "successful_delivery", "unsuccessful_delivery",
                "canceled", "returned"
              ]
            },
            deliveryAttempt: { bsonType: numberType, minimum: 0 },
            refundAmount: { bsonType: nullableNumber, minimum: 0 },
            refundedAt: { bsonType: ["date", "null"] },
            pointsEarned: { bsonType: numberType, minimum: 0 },
            items: {
              bsonType: "array",
              minItems: 1,
              items: {
                bsonType: "object",
                required: [
                  "bookId", "bookTitle", "listPrice", "finalPrice",
                  "quantity", "lineTotal"
                ],
                properties: {
                  bookId: { bsonType: "objectId" },
                  bookTitle: { bsonType: "string", minLength: 1 },
                  listPrice: { bsonType: numberType, minimum: 0 },
                  discountPercent: {
                    bsonType: nullableNumber,
                    minimum: 0,
                    maximum: 100
                  },
                  finalPrice: { bsonType: numberType, minimum: 0 },
                  costPrice: { bsonType: nullableNumber, minimum: 0 },
                  flashSaleId: { bsonType: nullableObjectId },
                  quantity: { bsonType: numberType, minimum: 1 },
                  lineTotal: { bsonType: numberType, minimum: 0 }
                }
              }
            },
            statusHistory: {
              bsonType: "array",
              minItems: 1,
              items: {
                bsonType: "object",
                required: ["toStatus", "changedAt"],
                properties: {
                  toStatus: {
                    enum: [
                      "pending", "prepare_to_deliver", "delivering",
                      "successful_delivery", "unsuccessful_delivery",
                      "canceled", "returned"
                    ]
                  },
                  changedBy: { bsonType: nullableObjectId },
                  changedAt: { bsonType: "date" }
                }
              }
            }
          }
        }
      },
      {
        $expr: {
          $ne: [
            { $eq: [{ $type: "$userId" }, "objectId"] },
            { $eq: [{ $type: "$sessionToken" }, "string"] }
          ]
        }
      },
      {
        $expr: {
          $eq: [
            "$totalAmount",
            {
              $add: [
                {
                  $subtract: [
                    {
                      $subtract: [
                        "$subtotal",
                        "$productDiscount"
                      ]
                    },
                    "$membershipDiscount"
                  ]
                },
                {
                  $subtract: [
                    "$shippingFee",
                    "$shippingDiscount"
                  ]
                }
              ]
            }
          ]
        }
      },
      {
        $expr: {
          $allElementsTrue: {
            $map: {
              input: "$items",
              as: "item",
              in: {
                $eq: [
                  "$$item.lineTotal",
                  { $multiply: ["$$item.finalPrice", "$$item.quantity"] }
                ]
              }
            }
          }
        }
      }
    ]
  },

  returnrequests: {
    $jsonSchema: {
      bsonType: "object",
      title: "Return request",
      required: [
        "orderId", "reasonType", "evidenceImages",
        "status", "pickupFee"
      ],
      properties: {
        orderId: { bsonType: "objectId" },
        userId: { bsonType: nullableObjectId },
        reasonType: {
          enum: [
            "defective", "wrong_item", "damaged_shipping",
            "changed_mind", "other"
          ]
        },
        evidenceImages: {
          bsonType: "array",
          items: { bsonType: "string" }
        },
        status: {
          enum: ["pending", "approved", "rejected", "completed"]
        },
        refundAmount: { bsonType: nullableNumber, minimum: 0 },
        pickupFee: { bsonType: numberType, minimum: 0 },
        processedBy: { bsonType: nullableObjectId }
      }
    }
  },

  inventoryreceipts: {
    $and: [
      {
        $jsonSchema: {
          bsonType: "object",
          title: "Inventory receipt",
          required: [
            "code", "creatorId", "status", "items", "totalValue"
          ],
          properties: {
            code: { bsonType: "string", minLength: 1 },
            creatorId: { bsonType: "objectId" },
            approverId: { bsonType: nullableObjectId },
            status: { enum: ["pending", "approved", "rejected"] },
            totalValue: { bsonType: numberType, minimum: 0 },
            items: {
              bsonType: "array",
              minItems: 1,
              items: {
                bsonType: "object",
                required: ["bookId", "quantity", "unitPrice", "totalPrice"],
                properties: {
                  bookId: { bsonType: "objectId" },
                  quantity: { bsonType: numberType, minimum: 1 },
                  unitPrice: { bsonType: numberType, minimum: 0 },
                  totalPrice: { bsonType: numberType, minimum: 0 }
                }
              }
            }
          }
        }
      },
      {
        $expr: {
          $allElementsTrue: {
            $map: {
              input: "$items",
              as: "item",
              in: {
                $eq: [
                  "$$item.totalPrice",
                  { $multiply: ["$$item.quantity", "$$item.unitPrice"] }
                ]
              }
            }
          }
        }
      },
      {
        $expr: {
          $eq: [
            "$totalValue",
            {
              $sum: {
                $map: {
                  input: "$items",
                  as: "item",
                  in: "$$item.totalPrice"
                }
              }
            }
          ]
        }
      }
    ]
  },

  vouchers: {
    $and: [
      {
        $jsonSchema: {
          bsonType: "object",
          title: "Voucher",
          required: [
            "code", "type", "discountType", "discountValue",
            "minOrderValue", "minMembershipTier", "usedCount",
            "isPublic", "isActive", "validFrom", "validTo"
          ],
          properties: {
            code: {
              bsonType: "string",
              minLength: 1,
              pattern: "^[A-Z0-9_-]+$"
            },
            type: {
              enum: ["product", "shipping", "wallet_deposit"]
            },
            discountType: { enum: ["percent", "fixed"] },
            discountValue: { bsonType: numberType, minimum: 0 },
            maxDiscountAmount: {
              bsonType: nullableNumber,
              minimum: 0
            },
            minOrderValue: { bsonType: numberType, minimum: 0 },
            minMembershipTier: {
              enum: ["than_thiet", "bac", "vang", "kim_cuong"]
            },
            totalQuantity: { bsonType: nullableNumber, minimum: 1 },
            maxUsesPerUser: { bsonType: nullableNumber, minimum: 1 },
            usedCount: { bsonType: numberType, minimum: 0 },
            isPublic: { bsonType: "bool" },
            isActive: { bsonType: "bool" },
            validFrom: { bsonType: "date" },
            validTo: { bsonType: "date" },
            createdBy: { bsonType: nullableObjectId }
          }
        }
      },
      { $expr: { $lt: ["$validFrom", "$validTo"] } },
      { $expr: { $gt: ["$discountValue", 0] } },
      {
        $expr: {
          $or: [
            { $ne: ["$discountType", "percent"] },
            { $lte: ["$discountValue", 100] }
          ]
        }
      },
      {
        $expr: {
          $or: [
            {
              $in: [
                { $type: "$totalQuantity" },
                ["missing", "null"]
              ]
            },
            { $lte: ["$usedCount", "$totalQuantity"] }
          ]
        }
      }
    ]
  },

  voucherusages: {
    $jsonSchema: {
      bsonType: "object",
      title: "Voucher usage counter",
      required: ["userId", "voucherId", "usedCount"],
      properties: {
        userId: { bsonType: "objectId" },
        voucherId: { bsonType: "objectId" },
        usedCount: { bsonType: numberType, minimum: 0 }
      }
    }
  },

  wallets: {
    $jsonSchema: {
      bsonType: "object",
      title: "Customer wallet",
      required: ["userId", "principalBalance", "bonusBalance"],
      properties: {
        userId: { bsonType: "objectId" },
        principalBalance: { bsonType: numberType, minimum: 0 },
        bonusBalance: { bsonType: numberType, minimum: 0 }
      }
    }
  },

  wallettransactions: {
    $and: [
      {
        $jsonSchema: {
          bsonType: "object",
          title: "Wallet ledger transaction",
          required: ["walletId", "type", "amount"],
          properties: {
            walletId: { bsonType: "objectId" },
            type: {
              enum: [
                "deposit", "bonus", "spend_bonus",
                "spend_principal", "refund", "withdraw"
              ]
            },
            amount: { bsonType: numberType },
            referenceId: { bsonType: nullableString },
            description: { bsonType: nullableString }
          }
        }
      },
      {
        $expr: {
          $switch: {
            branches: [
              {
                case: {
                  $in: ["$type", ["deposit", "bonus", "refund"]]
                },
                then: { $gt: ["$amount", 0] }
              },
              {
                case: {
                  $in: ["$type", ["spend_bonus", "spend_principal"]]
                },
                then: { $lt: ["$amount", 0] }
              }
            ],
            default: { $ne: ["$amount", 0] }
          }
        }
      }
    ]
  },

  depositpromotions: {
    $and: [
      {
        $jsonSchema: {
          bsonType: "object",
          title: "Automatic deposit promotion",
          required: [
            "minDeposit", "bonusPercent",
            "validFrom", "validTo", "isActive"
          ],
          properties: {
            minDeposit: { bsonType: numberType, minimum: 0 },
            bonusPercent: {
              bsonType: numberType,
              minimum: 0,
              maximum: 100
            },
            validFrom: { bsonType: "date" },
            validTo: { bsonType: "date" },
            isActive: { bsonType: "bool" }
          }
        }
      },
      { $expr: { $lt: ["$validFrom", "$validTo"] } }
    ]
  },

  adminlogs: {
    $jsonSchema: {
      bsonType: "object",
      title: "Admin audit log",
      required: ["adminId", "actionType", "targetType", "createdAt"],
      properties: {
        adminId: { bsonType: "objectId" },
        actionType: { bsonType: "string", minLength: 1 },
        targetType: { bsonType: "string", minLength: 1 },
        targetId: { bsonType: nullableObjectId },
        ipAddress: { bsonType: nullableString },
        createdAt: { bsonType: "date" }
      }
    }
  }
};

print(`Applying Bookstore integrity rules to database: ${databaseName}`);

// Run supplemental uniqueness checks before changing collection metadata.
assertNoDuplicateGroups(
  "addresses",
  [
    {
      $match: {
        userId: { $type: "objectId" },
        isDefault: true
      }
    },
    {
      $group: {
        _id: "$userId",
        count: { $sum: 1 },
        ids: { $push: "$_id" }
      }
    },
    { $match: { count: { $gt: 1 } } }
  ],
  "one default address per user"
);

assertNoDuplicateGroups(
  "dealhotitems",
  [
    {
      $group: {
        _id: "$bookId",
        count: { $sum: 1 },
        ids: { $push: "$_id" }
      }
    },
    { $match: { _id: { $type: "objectId" }, count: { $gt: 1 } } }
  ],
  "one Deal Hot item per book"
);

for (const [name, validator] of Object.entries(validators)) {
  applyValidator(name, validator);
}

// Source-declared indexes. createIndex is idempotent for equivalent specs.
const indexSpecs = [
  ["users", { email: 1 }, { sparse: true }],
  ["users", { phone: 1 }, { unique: true }],
  ["users", { role: 1 }, {}],
  ["users", { membershipTier: 1 }, {}],

  ["addresses", { userId: 1 }, {}],

  ["guestsessions", { expiresAt: 1 }, { expireAfterSeconds: 0 }],
  ["guestsessions", { sessionToken: 1 }, { unique: true }],

  ["carts", { userId: 1 }, {
    unique: true,
    partialFilterExpression: { userId: { $type: "objectId" } }
  }],
  ["carts", { sessionToken: 1 }, {
    unique: true,
    partialFilterExpression: { sessionToken: { $type: "string" } }
  }],

  ["bookclickhistories", { userId: 1, clickedAt: -1 }, {}],
  ["bookclickhistories", { sessionToken: 1, clickedAt: -1 }, {}],
  ["bookclickhistories", { userId: 1, bookId: 1, clickedAt: -1 }, {}],
  ["bookclickhistories", { sessionToken: 1, bookId: 1, clickedAt: -1 }, {}],
  ["bookclickhistories", { bookId: 1 }, {}],
  ["bookclickhistories", { clickedAt: 1 }, {
    expireAfterSeconds: 15552000
  }],

  ["books", { slug: 1 }, { unique: true }],
  ["books", { isbn: 1 }, { unique: true }],
  ["books", { categoryId: 1, isActive: 1 }, {}],
  ["books", { isActive: 1, isFeatured: 1 }, {}],
  ["books", { soldQuantity: -1 }, {}],
  ["books", { releaseDate: -1 }, {}],
  ["books", { finalPrice: 1 }, {}],
  ["books", { title: "text", author: "text" }, {}],

  ["categories", { slug: 1 }, { unique: true }],
  ["categories", { parentId: 1 }, {}],
  ["categories", { level: 1, sortOrder: 1 }, {}],

  ["reviews", { bookId: 1, createdAt: -1 }, {}],
  ["reviews", { userId: 1 }, {}],
  ["reviews", { bookId: 1, userId: 1 }, { unique: true }],

  ["dealhotitems", { isActive: 1, displayOrder: 1 }, {}],

  ["flashsales", { startTime: 1, endTime: 1 }, {}],
  ["flashsales", { isActive: 1 }, {}],
  ["flashsales", { "items.bookId": 1 }, {}],

  ["orders", { orderCode: 1 }, { unique: true }],
  ["orders", { userId: 1, createdAt: -1 }, {}],
  ["orders", { sessionToken: 1 }, {}],
  ["orders", { orderCode: 1, recipientPhone: 1 }, {}],
  ["orders", { status: 1, createdAt: -1 }, {}],
  ["orders", { paymentMethod: 1 }, {}],
  ["orders", { createdAt: -1 }, {}],

  ["returnrequests", { orderId: 1 }, { unique: true }],
  ["returnrequests", { status: 1 }, {}],
  ["returnrequests", { userId: 1 }, {}],

  ["inventoryreceipts", { code: 1 }, { unique: true }],
  ["inventoryreceipts", { status: 1 }, {}],
  ["inventoryreceipts", { createdAt: -1 }, {}],

  ["vouchers", { code: 1 }, { unique: true }],
  ["vouchers", { isActive: 1, isPublic: 1 }, {}],
  ["vouchers", { validFrom: 1, validTo: 1 }, {}],
  ["vouchers", { type: 1 }, {}],

  ["voucherusages", { userId: 1, voucherId: 1 }, { unique: true }],
  ["voucherusages", { voucherId: 1 }, {}],

  ["wallets", { userId: 1 }, { unique: true }],

  ["wallettransactions", { walletId: 1, createdAt: -1 }, {}],
  ["wallettransactions", { type: 1 }, {}],
  ["wallettransactions", { walletId: 1, referenceId: 1 }, {
    unique: true,
    partialFilterExpression: {
      type: "deposit",
      referenceId: { $type: "string" }
    }
  }],

  ["depositpromotions", { isActive: 1, validFrom: 1, validTo: 1 }, {}],

  ["adminlogs", { adminId: 1, createdAt: -1 }, {}],
  ["adminlogs", { actionType: 1 }, {}],
  ["adminlogs", { targetType: 1, targetId: 1 }, {}],
  ["adminlogs", { createdAt: -1 }, { expireAfterSeconds: 604800 }]
];

for (const [name, keys, options] of indexSpecs) {
  createIndex(name, keys, options);
}

// Additional integrity indexes not present in the current Mongoose schemas.
createIndex(
  "addresses",
  { userId: 1 },
  {
    name: "uq_address_default_per_user",
    unique: true,
    partialFilterExpression: {
      userId: { $type: "objectId" },
      isDefault: true
    }
  }
);

createIndex(
  "dealhotitems",
  { bookId: 1 },
  {
    name: "uq_dealhot_book",
    unique: true
  }
);

print("Bookstore database integrity rules applied successfully.");
