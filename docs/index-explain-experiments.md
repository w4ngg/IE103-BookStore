# Thí nghiệm index bằng `explain()` trong mongosh và MongoDB Compass

Tài liệu này cung cấp một script độc lập để kiểm tra index của bốn chức năng đang có trong source:

1. Admin thêm một cuốn sách mới.
2. Admin cập nhật phần trăm giảm giá của một cuốn sách.
3. Customer tìm sách theo `title` hoặc `author`.
4. Admin xóa một category không có category con và không chứa sách đang hoạt động.

Script tạo dữ liệu có prefix `idx-explain-lab-`, chạy thí nghiệm, sau đó tự xóa toàn bộ dữ liệu thử. Không chạy trên database production nếu chưa có backup và quyền phù hợp.

## 1. Các index được kiểm tra

| Chức năng | Query trong source | Index liên quan |
|---|---|---|
| Thêm sách | Kiểm tra `Book.findOne({ isbn })`, sau đó `Book.create()` | `books.isbn_1` unique, `books.slug_1` unique và các index khác phải được cập nhật khi insert |
| Cập nhật giảm giá | `Book.findById(id)`, gán `discountPercent`, sau đó `book.save()` | Index mặc định `books._id_`; `discountPercent` không cần index cho point update theo `_id` |
| Tìm kiếm | `{ isActive: true, $text: { $search: q } }` và sort theo `textScore` | Text index `{ title: "text", author: "text" }` |
| Xóa category | Kiểm tra category con, kiểm tra sách active, rồi xóa theo `_id` | `categories.parentId_1`, `books.categoryId_1_isActive_1`, `_id_` |

Lưu ý quan trọng: MongoDB không hỗ trợ `explain()` trực tiếp cho `insertOne()`. Vì insert không có bước tìm document như `find()`, thí nghiệm insert sẽ:

- Dùng `explain("executionStats")` cho bước kiểm tra ISBN đang có trong route admin.
- Đo thời gian thực tế của `insertOne()`.
- Thử insert ISBN trùng để chứng minh unique index bảo vệ dữ liệu.
- Liệt kê các index mà MongoDB phải cập nhật khi thêm document.

Thời gian của một lần insert không phải benchmark chính xác. Giá trị chính của thí nghiệm này là kiểm tra query plan và tính toàn vẹn do unique index.

### 1.1 Cách so sánh không index và có index an toàn

Không nên `dropIndex()` trên collection thật chỉ để thí nghiệm. Script dùng hai cách:

**Đối với truy vấn đọc:**

```javascript
// Ép MongoDB bỏ qua index và quét collection.
db.books
  .find({ isbn: "..." })
  .hint({ $natural: 1 })
  .explain("executionStats");

// Ép MongoDB dùng đúng index cần thử.
db.books
  .find({ isbn: "..." })
  .hint("isbn_1")
  .explain("executionStats");
```

`hint({ $natural: 1 })` tạo trường hợp đối chứng `COLLSCAN` mà không xóa, ẩn hoặc thay đổi index thật.

**Đối với insert:**

`insertOne()` không hỗ trợ `explain()` và mọi index hiện có đều phải được cập nhật khi ghi. Script tạo hai collection tạm:

- Collection A chỉ có `_id_` mặc định.
- Collection B có bộ index giống Book.

Sau đó script `insertMany()` cùng một tập document vào hai collection và so sánh thời gian. Hai collection tạm được drop trong `finally`.

**Đối với update phần trăm giảm giá:**

Script dùng cùng predicate `{ _id: bookId }` nhưng ép hai kế hoạch:

```javascript
// Không dùng index để tìm Book.
{ multi: false, hint: { $natural: 1 } }

// Dùng index mặc định để tìm Book.
{ multi: false, hint: "_id_" }
```

`explain()` cho biết chi phí tìm document nhưng không thực hiện update. Sau đó
script chạy một update thật trên sách thử nghiệm và dùng `bulkWrite()` trên hai
collection tạm để so sánh thời gian của nhiều lần cập nhật `discountPercent`.

**Đối với `$text`:**

MongoDB bắt buộc phải có text index mới chạy được `$text`; không thể ép cùng query `$text` chạy `COLLSCAN`. Vì vậy script so sánh:

- Có index: `$text` đúng như source customer search.
- Không dùng index tìm kiếm: regex `title/author` kết hợp `.hint({ $natural: 1 })`.

## 2. Cách chạy

### Chạy trong MongoDB Compass

1. Kết nối tới MongoDB Atlas.
2. Chọn đúng database của Bookstore.
3. Mở `MONGOSH` ở phía dưới cửa sổ Compass.
4. Dán toàn bộ script ở mục 3 và chạy.

### Chạy bằng mongosh

```bash
mongosh "mongodb+srv://USER:PASSWORD@HOST/BOOKSTORE_DB"
```

Sau khi kết nối, dán toàn bộ script ở mục 3.

## 3. Script thí nghiệm đầy đủ

```javascript
/*
 * Bookstore index experiments.
 *
 * Tests:
 *   1. Admin inserts a new book.
 *   2. Discount percentage update with and without an index lookup.
 *   3. Customer searches by title/author with the text index.
 *   4. Admin deletes a category without violating business rules.
 *
 * The script cleans its own test data in a finally block.
 */

const databaseName = db.getName();
const forbiddenDatabases = new Set(["admin", "config", "local"]);

if (forbiddenDatabases.has(databaseName)) {
  throw new Error(
    `Database "${databaseName}" không phải database ứng dụng. ` +
    "Hãy chọn đúng database Bookstore trước khi chạy."
  );
}

const TEST_PREFIX = "idx-explain-lab-";
const runId = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
const testCategoryId = new ObjectId();
const testBookId = new ObjectId();
const testCategorySlug = `${TEST_PREFIX}category-${runId}`;
const testBookSlug = `${TEST_PREFIX}book-${runId}`;
const testIsbn = `IDX-EXPLAIN-${runId}`;
const searchTerm = "CodexExplainAuthor";
const writeNoIndexCollectionName =
  `idx_explain_books_no_index_${runId.replaceAll("-", "_")}`;
const writeWithIndexCollectionName =
  `idx_explain_books_with_index_${runId.replaceAll("-", "_")}`;
const WRITE_BENCHMARK_DOCUMENTS = 2000;
const UPDATE_BENCHMARK_ITERATIONS = 200;

function section(title) {
  print("\n");
  print("=".repeat(80));
  print(title);
  print("=".repeat(80));
}

function collectPlanInfo(node, result = { stages: [], indexes: [] }) {
  if (!node || typeof node !== "object") return result;

  if (typeof node.stage === "string" && !result.stages.includes(node.stage)) {
    result.stages.push(node.stage);
  }

  if (
    typeof node.indexName === "string" &&
    !result.indexes.includes(node.indexName)
  ) {
    result.indexes.push(node.indexName);
  }

  for (const value of Object.values(node)) {
    if (Array.isArray(value)) {
      for (const item of value) collectPlanInfo(item, result);
    } else if (value && typeof value === "object") {
      collectPlanInfo(value, result);
    }
  }

  return result;
}

function summarizeExplain(label, explainResult) {
  const planInfo = collectPlanInfo(explainResult.queryPlanner?.winningPlan);
  collectPlanInfo(explainResult.executionStats?.executionStages, planInfo);
  const stats = explainResult.executionStats || {};

  print(`\n${label}`);
  printjson({
    namespace: explainResult.queryPlanner?.namespace,
    stages: planInfo.stages,
    indexesUsed: planInfo.indexes,
    nReturned: stats.nReturned,
    totalKeysExamined: stats.totalKeysExamined,
    totalDocsExamined: stats.totalDocsExamined,
    executionTimeMillis: stats.executionTimeMillis
  });
}

function findIndex(collectionName, predicate) {
  return db.getCollection(collectionName).getIndexes().find(predicate);
}

function requireIndex(collectionName, predicate, description) {
  const index = findIndex(collectionName, predicate);

  if (!index) {
    throw new Error(
      `Thiếu index "${description}" trên collection ${collectionName}.`
    );
  }

  print(`OK index ${collectionName}.${index.name}`);
  return index;
}

function benchmarkDiscountUpdates(collection, targetId, hint, iterations) {
  const operations = Array.from({ length: iterations }, (_, index) => ({
    updateOne: {
      filter: { _id: targetId },
      // Luân phiên giá trị để mọi operation đều thực sự sửa document.
      update: {
        $set: {
          discountPercent: index % 2 === 0 ? 15 : 25,
          updatedAt: new Date()
        }
      },
      hint
    }
  }));

  const startedAt = Date.now();
  const result = collection.bulkWrite(operations, { ordered: true });

  return {
    elapsedMillis: Date.now() - startedAt,
    matchedCount: result.matchedCount,
    modifiedCount: result.modifiedCount
  };
}

function collectionExists(name) {
  return db.getCollectionInfos({ name }).length === 1;
}

function cleanTestData() {
  // Chỉ xóa đúng document và collection được tạo trong lần chạy hiện tại.
  const removedBooks = db.books.deleteMany({
    $or: [
      { _id: testBookId },
      { slug: testBookSlug },
      { isbn: testIsbn }
    ]
  });

  const removedCategories = db.categories.deleteMany({
    $or: [
      { _id: testCategoryId },
      { slug: testCategorySlug }
    ]
  });

  for (const collectionName of [
    writeNoIndexCollectionName,
    writeWithIndexCollectionName
  ]) {
    if (collectionExists(collectionName)) {
      db.getCollection(collectionName).drop();
      print(`Dropped temporary collection: ${collectionName}`);
    }
  }

  print(
    `Cleanup: books=${removedBooks.deletedCount}, ` +
    `categories=${removedCategories.deletedCount}`
  );
}

section("PRECHECK - Database và index");
print(`Database đang dùng: ${databaseName}`);

const isbnIndex = requireIndex(
  "books",
  index => index.key?.isbn === 1 && index.unique === true,
  "unique ISBN"
);

const slugIndex = requireIndex(
  "books",
  index => index.key?.slug === 1 && index.unique === true,
  "unique slug"
);

const textIndex = requireIndex(
  "books",
  index => index.weights?.title === 1 && index.weights?.author === 1,
  "text title + author"
);

const categoryParentIndex = requireIndex(
  "categories",
  index => index.key?.parentId === 1,
  "category parentId"
);

const bookCategoryActiveIndex = requireIndex(
  "books",
  index =>
    index.key?.categoryId === 1 &&
    index.key?.isActive === 1 &&
    Object.keys(index.key).length === 2,
  "book categoryId + isActive"
);

cleanTestData();

try {
  section("SETUP - Tạo category lá dùng riêng cho thí nghiệm");

  db.categories.insertOne({
    _id: testCategoryId,
    name: `Index Explain Category ${runId}`,
    slug: testCategorySlug,
    parentId: null,
    level: 0,
    sortOrder: 999999,
    isActive: true,
    createdAt: new Date(),
    updatedAt: new Date()
  });

  print(`Đã tạo category thử nghiệm: ${testCategoryId}`);

  // --------------------------------------------------------------------------
  // TEST 1: ADMIN INSERTS A NEW BOOK
  // --------------------------------------------------------------------------
  section("TEST 1 - Admin thêm một cuốn sách mới");

  const isbnCheckBeforeNoIndex = db.books
    .find({ isbn: testIsbn })
    .hint({ $natural: 1 })
    .limit(1)
    .explain("executionStats");

  summarizeExplain(
    "1A. KHÔNG INDEX - kiểm tra ISBN trước insert",
    isbnCheckBeforeNoIndex
  );

  const isbnCheckBeforeWithIndex = db.books
    .find({ isbn: testIsbn })
    .hint(isbnIndex.name)
    .limit(1)
    .explain("executionStats");

  summarizeExplain(
    "1B. CÓ INDEX - kiểm tra ISBN trước insert",
    isbnCheckBeforeWithIndex
  );

  const bookIndexes = db.books.getIndexes().map(index => ({
    name: index.name,
    key: index.key,
    unique: index.unique === true
  }));

  print("\nCác index phải được cập nhật khi insert book:");
  printjson(bookIndexes);

  const bookDocument = {
    _id: testBookId,
    title: `Index Explain Book ${runId}`,
    slug: testBookSlug,
    author: searchTerm,
    publisher: "Bookstore Index Lab",
    categoryId: testCategoryId,
    isbn: testIsbn,
    description: "Document cô lập dùng để thí nghiệm index.",
    images: [],
    costPrice: 0,
    listPrice: 150000,
    discountPercent: 10,
    finalPrice: 135000,
    stockQuantity: 0,
    soldQuantity: 0,
    isActive: true,
    isFeatured: false,
    avgRating: 0,
    reviewCount: 0,
    createdAt: new Date(),
    updatedAt: new Date()
  };

  const insertStartedAt = Date.now();
  const insertResult = db.books.insertOne(bookDocument);
  const insertElapsedMs = Date.now() - insertStartedAt;

  print("\n1C. Kết quả insertOne() trên collection thật");
  printjson({
    acknowledged: insertResult.acknowledged,
    insertedId: insertResult.insertedId,
    elapsedMs: insertElapsedMs
  });

  const isbnCheckAfterNoIndex = db.books
    .find({ isbn: testIsbn })
    .hint({ $natural: 1 })
    .limit(1)
    .explain("executionStats");

  summarizeExplain(
    "1D. KHÔNG INDEX - kiểm tra ISBN sau insert",
    isbnCheckAfterNoIndex
  );

  const isbnCheckAfterWithIndex = db.books
    .find({ isbn: testIsbn })
    .hint(isbnIndex.name)
    .limit(1)
    .explain("executionStats");

  summarizeExplain(
    "1E. CÓ INDEX - kiểm tra ISBN sau insert",
    isbnCheckAfterWithIndex
  );

  print("\n1F. Thử insert ISBN trùng để kiểm tra unique index");

  try {
    db.books.insertOne({
      ...bookDocument,
      _id: new ObjectId(),
      slug: `${testBookSlug}-duplicate`,
      createdAt: new Date(),
      updatedAt: new Date()
    });

    throw new Error("UNEXPECTED: unique ISBN index không chặn document trùng.");
  } catch (error) {
    if (error.code !== 11000) throw error;

    print("PASS: unique index đã chặn ISBN trùng với lỗi E11000.");
    print(error.message);
  }

  section("TEST 1G - Chi phí insert khi không có và có index nghiệp vụ");

  db.createCollection(writeNoIndexCollectionName);
  db.createCollection(writeWithIndexCollectionName);

  const noIndexCollection = db.getCollection(writeNoIndexCollectionName);
  const withIndexCollection = db.getCollection(writeWithIndexCollectionName);

  // Collection "không index" vẫn luôn có index _id_ mặc định.
  withIndexCollection.createIndex({ slug: 1 }, { unique: true });
  withIndexCollection.createIndex({ isbn: 1 }, { unique: true });
  withIndexCollection.createIndex({ categoryId: 1, isActive: 1 });
  withIndexCollection.createIndex({ isActive: 1, isFeatured: 1 });
  withIndexCollection.createIndex({ soldQuantity: -1 });
  withIndexCollection.createIndex({ releaseDate: -1 });
  withIndexCollection.createIndex({ finalPrice: 1 });
  withIndexCollection.createIndex({ title: "text", author: "text" });

  const benchmarkDocuments = Array.from(
    { length: WRITE_BENCHMARK_DOCUMENTS },
    (_, index) => ({
      _id: new ObjectId(),
      title: `Benchmark Book ${runId} ${index}`,
      slug: `benchmark-${runId}-${index}`,
      author: `Benchmark Author ${index % 20}`,
      categoryId: testCategoryId,
      isbn: `BENCH-${runId}-${index}`,
      images: [],
      costPrice: 0,
      listPrice: 100000 + index,
      discountPercent: 0,
      finalPrice: 100000 + index,
      stockQuantity: 0,
      soldQuantity: 0,
      isActive: true,
      isFeatured: false,
      avgRating: 0,
      reviewCount: 0,
      releaseDate: new Date(),
      createdAt: new Date(),
      updatedAt: new Date()
    })
  );

  let benchmarkStartedAt = Date.now();
  noIndexCollection.insertMany(benchmarkDocuments, { ordered: false });
  const noIndexInsertMillis = Date.now() - benchmarkStartedAt;

  benchmarkStartedAt = Date.now();
  withIndexCollection.insertMany(benchmarkDocuments, { ordered: false });
  const withIndexInsertMillis = Date.now() - benchmarkStartedAt;

  printjson({
    documentsPerCollection: WRITE_BENCHMARK_DOCUMENTS,
    noBusinessIndexes: {
      collection: writeNoIndexCollectionName,
      indexes: noIndexCollection.getIndexes().map(index => index.name),
      insertMillis: noIndexInsertMillis
    },
    withBookIndexes: {
      collection: writeWithIndexCollectionName,
      indexes: withIndexCollection.getIndexes().map(index => index.name),
      insertMillis: withIndexInsertMillis
    },
    additionalWriteCostMillis:
      withIndexInsertMillis - noIndexInsertMillis
  });

  print(
    "Chạy benchmark nhiều lần và đổi thứ tự hai collection nếu cần kết quả " +
    "ổn định hơn; một lần chạy có thể chịu ảnh hưởng cache và tải Atlas."
  );

  // --------------------------------------------------------------------------
  // TEST 2: UPDATE THE DISCOUNT PERCENTAGE OF ONE BOOK
  // --------------------------------------------------------------------------
  section("TEST 2 - Admin cập nhật phần trăm giảm giá của một cuốn sách");

  /*
   * Route admin tìm Book theo _id, gán discountPercent rồi gọi book.save().
   * explain() chỉ chạy thử kế hoạch và không sửa document.
   */
  const discountUpdateNoIndexExplain = db.books
    .explain("executionStats")
    .update(
      { _id: testBookId },
      { $set: { discountPercent: 25 } },
      { multi: false, hint: { $natural: 1 } }
    );

  summarizeExplain(
    "2A. KHÔNG INDEX - tìm sách và cập nhật giảm giá bằng COLLSCAN",
    discountUpdateNoIndexExplain
  );

  const discountUpdateWithIndexExplain = db.books
    .explain("executionStats")
    .update(
      { _id: testBookId },
      { $set: { discountPercent: 25 } },
      { multi: false, hint: "_id_" }
    );

  summarizeExplain(
    "2B. CÓ INDEX _id_ - tìm sách và cập nhật giảm giá",
    discountUpdateWithIndexExplain
  );

  const discountBeforeUpdate = db.books.findOne(
    { _id: testBookId },
    { discountPercent: 1, finalPrice: 1 }
  );

  const discountUpdateResult = db.books.updateOne(
    { _id: testBookId },
    {
      $set: {
        discountPercent: 25,
        updatedAt: new Date()
      }
    },
    { hint: "_id_" }
  );

  const discountAfterUpdate = db.books.findOne(
    { _id: testBookId },
    { discountPercent: 1, finalPrice: 1 }
  );

  print("\n2C. Cập nhật giảm giá thật trên sách thử nghiệm");
  printjson({
    matchedCount: discountUpdateResult.matchedCount,
    modifiedCount: discountUpdateResult.modifiedCount,
    discountBefore: discountBeforeUpdate?.discountPercent,
    discountAfter: discountAfterUpdate?.discountPercent,
    finalPriceBefore: discountBeforeUpdate?.finalPrice,
    finalPriceImmediatelyAfter: discountAfterUpdate?.finalPrice
  });

  if (
    discountUpdateResult.modifiedCount !== 1 ||
    discountAfterUpdate?.discountPercent !== 25
  ) {
    throw new Error("Cập nhật phần trăm giảm giá không thành công.");
  }

  /*
   * Hai collection tạm có cùng dữ liệu và cùng thứ tự insert.
   * Trường discountPercent không nằm trong index, nên benchmark chủ yếu đo chi phí
   * tìm document: COLLSCAN so với _id_ IXSCAN.
   */
  const updateTargetId =
    benchmarkDocuments[WRITE_BENCHMARK_DOCUMENTS - 1]._id;

  const noIndexUpdateBenchmark = benchmarkDiscountUpdates(
    noIndexCollection,
    updateTargetId,
    { $natural: 1 },
    UPDATE_BENCHMARK_ITERATIONS
  );

  const withIndexUpdateBenchmark = benchmarkDiscountUpdates(
    withIndexCollection,
    updateTargetId,
    "_id_",
    UPDATE_BENCHMARK_ITERATIONS
  );

  print("\n2D. Benchmark cập nhật discountPercent");
  printjson({
    documentsPerCollection: WRITE_BENCHMARK_DOCUMENTS,
    updatesPerCollection: UPDATE_BENCHMARK_ITERATIONS,
    withoutIndexLookup: {
      collection: writeNoIndexCollectionName,
      hint: { $natural: 1 },
      ...noIndexUpdateBenchmark
    },
    withIdIndexLookup: {
      collection: writeWithIndexCollectionName,
      hint: "_id_",
      ...withIndexUpdateBenchmark
    },
    elapsedDifferenceMillis:
      noIndexUpdateBenchmark.elapsedMillis -
      withIndexUpdateBenchmark.elapsedMillis
  });

  print(
    "Nếu elapsedDifferenceMillis > 0, tra cứu bằng _id_ nhanh hơn trong lần " +
    "chạy này. Hãy ưu tiên totalDocsExamined và chạy benchmark nhiều lần."
  );

  // --------------------------------------------------------------------------
  // TEST 3: CUSTOMER SEARCHES BY TITLE OR AUTHOR
  // --------------------------------------------------------------------------
  section("TEST 3 - Customer tìm sách theo title hoặc author");
  const BookSearch = "Index";
  const textSearchExplain = db.books
    .find(
      {
        isActive: true,
        $text: { $search: BookSearch }
      },
      {
        title: 1,
        author: 1,
        slug: 1,
        score: { $meta: "textScore" }
      }
    )
    .sort({ score: { $meta: "textScore" } })
    .limit(10)
    .explain("executionStats");

  summarizeExplain(
    "3A. Query đúng như customer search: $text + textScore",
    textSearchExplain
  );

  const textSearchResults = db.books
    .find(
      {
        isActive: true,
        $text: { $search: BookSearch }
      },
      {
        title: 1,
        author: 1,
        slug: 1,
        score: { $meta: "textScore" }
      }
    )
    .sort({ score: { $meta: "textScore" } })
    .limit(10)
    .toArray();

  print("\nKết quả tìm kiếm thực tế:");
  printjson(textSearchResults);

  const regexSearchExplain = db.books
    .find({
      isActive: true,
      $or: [
        { title: { $regex: BookSearch, $options: "i" } },
        { author: { $regex: BookSearch, $options: "i" } }
      ]
    })
    .hint({ $natural: 1 })
    .limit(10)
    .explain("executionStats");

  summarizeExplain(
    "3B. KHÔNG INDEX TÌM KIẾM - regex và COLLSCAN",
    regexSearchExplain
  );

  print(
    "\nSo sánh 3A và 3B bằng totalKeysExamined/totalDocsExamined. " +
    "Query $text phải dùng text index; regex có thể COLLSCAN hoặc quét nhiều " +
    "entry của index isActive hơn."
  );

  // --------------------------------------------------------------------------
  // TEST 4: ADMIN DELETES A VALID LEAF CATEGORY
  // --------------------------------------------------------------------------
  section("TEST 4 - Xóa category không vi phạm logic");

  // Remove the test book first. The category must contain no active book.
  const removedTestBook = db.books.deleteOne({ _id: testBookId });
  print(`Đã xóa sách thử trước khi xóa category: ${removedTestBook.deletedCount}`);

  const childCheckNoIndexExplain = db.categories
    .find({
      parentId: testCategoryId,
      isActive: true
    })
    .hint({ $natural: 1 })
    .limit(1)
    .explain("executionStats");

  summarizeExplain(
    "4A. KHÔNG INDEX - kiểm tra category con active",
    childCheckNoIndexExplain
  );

  const childCheckWithIndexExplain = db.categories
    .find({
      parentId: testCategoryId,
      isActive: true
    })
    .hint(categoryParentIndex.name)
    .limit(1)
    .explain("executionStats");

  summarizeExplain(
    "4B. CÓ INDEX - kiểm tra category con active",
    childCheckWithIndexExplain
  );

  const activeBookCheckNoIndexExplain = db.books
    .find({
      categoryId: testCategoryId,
      isActive: true
    })
    .hint({ $natural: 1 })
    .limit(1)
    .explain("executionStats");

  summarizeExplain(
    "4C. KHÔNG INDEX - kiểm tra sách active thuộc category",
    activeBookCheckNoIndexExplain
  );

  const activeBookCheckWithIndexExplain = db.books
    .find({
      categoryId: testCategoryId,
      isActive: true
    })
    .hint(bookCategoryActiveIndex.name)
    .limit(1)
    .explain("executionStats");

  summarizeExplain(
    "4D. CÓ INDEX - kiểm tra sách active thuộc category",
    activeBookCheckWithIndexExplain
  );

  const hasActiveChild = db.categories.findOne({
    parentId: testCategoryId,
    isActive: true
  });

  const hasActiveBook = db.books.findOne({
    categoryId: testCategoryId,
    isActive: true
  });

  if (hasActiveChild) {
    throw new Error("Không được xóa: category thử nghiệm có category con active.");
  }

  if (hasActiveBook) {
    throw new Error("Không được xóa: category thử nghiệm còn chứa sách active.");
  }

  /*
   * explain(findAndModify) phân tích predicate xóa nhưng không xóa dữ liệu.
   * Sau explain, script mới gọi deleteOne() thật.
   */
  const categoryLookupNoIndexExplain = db.categories
    .find({ _id: testCategoryId })
    .hint({ $natural: 1 })
    .limit(1)
    .explain("executionStats");

  summarizeExplain(
    "4E. KHÔNG INDEX - tìm category cần xóa",
    categoryLookupNoIndexExplain
  );

  const categoryLookupWithIndexExplain = db.categories
    .find({ _id: testCategoryId })
    .hint("_id_")
    .limit(1)
    .explain("executionStats");

  summarizeExplain(
    "4F. CÓ INDEX _id_ - tìm category cần xóa",
    categoryLookupWithIndexExplain
  );

  const categoryDeleteExplain = db.categories
    .explain("executionStats")
    .findAndModify({
      query: { _id: testCategoryId },
      remove: true
    });

  summarizeExplain(
    "4G. Explain thao tác xóa category thật theo _id",
    categoryDeleteExplain
  );

  const categoryDeleteResult = db.categories.deleteOne({
    _id: testCategoryId
  });

  print("\n4H. Kết quả xóa category");
  printjson(categoryDeleteResult);

  if (categoryDeleteResult.deletedCount !== 1) {
    throw new Error("Xóa category thử nghiệm không thành công.");
  }

  print("\nPASS: Hoàn thành cả 4 thí nghiệm.");
} finally {
  section("FINAL CLEANUP");
  cleanTestData();
}
```

## 4. Cách đọc kết quả `explain`

Script rút gọn các trường quan trọng:

| Trường | Ý nghĩa |
|---|---|
| `stages` | Các stage của winning plan, thường gặp `IXSCAN`, `FETCH`, `TEXT_MATCH`, `COLLSCAN`, `DELETE` |
| `indexesUsed` | Tên index được winning plan sử dụng |
| `nReturned` | Số document query trả về |
| `totalKeysExamined` | Số entry index đã quét |
| `totalDocsExamined` | Số document đã đọc để kiểm tra |
| `executionTimeMillis` | Thời gian thực thi do explain ghi nhận |

Không nên chỉ nhìn `executionTimeMillis`, đặc biệt khi database có ít dữ liệu hoặc cache đã nóng. Hai tỷ lệ hữu ích hơn:

```text
totalDocsExamined / nReturned
totalKeysExamined / nReturned
```

Với query trả về một document:

- Tốt: quét xấp xỉ một key và một document.
- Cần xem lại: trả về một document nhưng quét hàng nghìn document.
- `COLLSCAN`: đọc tuần tự collection, thường không phù hợp khi dữ liệu lớn.
- `IXSCAN`: index được sử dụng.
- `FETCH`: sau khi tìm key trong index, MongoDB đọc document để kiểm tra field hoặc trả dữ liệu.

## 5. Cách đọc kết quả so sánh

### 5.1 Truy vấn không dùng index

Kết quả của truy vấn có `.hint({ $natural: 1 })` thường có:

- `scanType: "COLLSCAN"`;
- `indexesUsed: []`;
- `totalKeysExamined: 0`;
- `totalDocsExamined` có thể gần bằng tổng số document trong collection.

Đây là cách tạo trường hợp MongoDB phải duyệt collection mà không cần xóa index
thật khỏi database.

### 5.2 Truy vấn có dùng index

Kết quả của truy vấn có `.hint(indexName)` thường có:

- `scanType: "IXSCAN"` hoặc stage chuyên biệt như `TEXT_MATCH`;
- `indexesUsed` chứa index được ép sử dụng;
- số document phải đọc thường thấp hơn truy vấn `COLLSCAN`;
- với truy vấn ISBN chính xác, `nReturned`, `totalKeysExamined` và
  `totalDocsExamined` thường đều xấp xỉ `1`.

Không nên chỉ so sánh `executionTimeMillis`, vì collection nhỏ có thể trả về `0 ms`
ở cả hai trường hợp. Các chỉ số `totalDocsExamined`, `totalKeysExamined`,
`scanType` và `indexesUsed` thể hiện sự khác biệt rõ hơn.

### 5.3 Test 1: thêm sách

`insertOne()` không hỗ trợ `explain()`. Test 1G vì vậy tạo:

- một collection tạm chỉ có index mặc định `_id_`;
- một collection tạm có các index nghiệp vụ giống collection `books`;
- cùng một batch document được insert vào cả hai collection.

Collection có nhiều index thường cần nhiều thời gian ghi hơn vì MongoDB phải cập
nhật tất cả index sau mỗi lần insert. Đây là đánh đổi để tăng tốc truy vấn đọc và
thực thi unique constraint. Kết quả một lần chạy có thể dao động, nên chạy nhiều
lần với cùng số document nếu cần số liệu báo cáo ổn định.

Hai collection benchmark chỉ là dữ liệu tạm và được drop trong khối `finally`.
Script không drop index của collection `books`.

### 5.4 Test 2: cập nhật phần trăm giảm giá

Source hiện tại cập nhật sách theo quy trình:

1. Route `PUT /api/admin/books/:id` gọi `Book.findById(req.params.id)`.
2. `discountPercent` nằm trong whitelist các field được phép cập nhật.
3. Route gán giá trị mới rồi gọi `book.save()`.
4. Atlas Trigger bên ngoài repository tính lại `finalPrice`.

Index `_id_` giúp bước tìm đúng cuốn sách không phải quét toàn bộ collection.

Kết quả kỳ vọng:

- `2A` dùng `$natural`, xuất hiện `COLLSCAN` và có thể đọc nhiều document;
- `2B` dùng `_id_`, xuất hiện `IXSCAN` và thường chỉ đọc một document;
- `2C` đổi `discountPercent` của sách thử nghiệm từ `10` thành `25`;
- `2D` thường cho thấy tổng thời gian cập nhật bằng `_id_` thấp hơn quét collection.

Không cần tạo index riêng cho `discountPercent` nếu nghiệp vụ luôn tìm một Book
theo `_id`. Chỉ cân nhắc index đó khi hệ thống có query thực tế lọc hoặc sắp xếp
nhiều sách trực tiếp theo phần trăm giảm giá.

Benchmark dùng `bulkWrite()` để giảm ảnh hưởng của độ trễ mạng giữa mongosh và
MongoDB. Các operation luân phiên giữa `15%` và `25%`, bảo đảm mỗi operation thực
sự thay đổi document. `discountPercent` không nằm trong các index hiện tại, nên
sự khác biệt chủ yếu đến từ cách MongoDB tìm document.

`finalPriceImmediatelyAfter` chỉ dùng để quan sát. Script không khẳng định giá này
đã được cập nhật ngay vì Atlas Trigger chạy ngoài repository và có thể xử lý bất
đồng bộ. Hai collection benchmark cũng không mô phỏng Atlas Trigger.

### 5.5 Test 3: tìm kiếm

- Query regex được ép `.hint({ $natural: 1 })` để tạo mốc `COLLSCAN`.
- Query `$text` dùng text index `title_text_author_text`.
- Hai query không hoàn toàn tương đương về ngữ nghĩa: `$text` phân tích từ theo
  text index, còn regex kiểm tra chuỗi ký tự. Cách đối chiếu này được dùng vì
  `$text` không thể chạy nếu collection không có text index.

### 5.6 Test 4: xóa category

Trước khi xóa, script so sánh hai kế hoạch cho từng điều kiện toàn vẹn:

- tìm category con: `$natural` so với index `parentId_1`;
- tìm sách đang hoạt động: `$natural` so với index ghép
  `{ categoryId: 1, isActive: 1 }`;
- tìm category theo `_id`: `$natural` so với index `_id_`.

Nếu category có category con hoặc sách đang hoạt động thì script dừng xóa. Khi hợp
lệ, thao tác xóa theo `_id` dùng index `_id_`.

## 6. Liên hệ với source hiện tại

Các đoạn được mô phỏng:

- `server/src/routes/admin/book.routes.ts`: kiểm tra ISBN, tạo Book và cập nhật
  `discountPercent` theo `_id` bằng `.save()`.
- `server/src/routes/book.routes.ts`: `$text` search theo `title/author`, sort theo `textScore`.
- `server/src/routes/admin/category.routes.ts`: kiểm tra child, kiểm tra Book active, sau đó `findByIdAndDelete()`.

Script chạy trực tiếp ở database nên không thực hiện JWT/RBAC, Mongoose default, Mongoose middleware, Atlas Trigger hay `AdminLog`. Mục tiêu của nó chỉ là thí nghiệm query plan, index và database constraint.

## 7. Tài liệu MongoDB

- `db.collection.explain()`: https://www.mongodb.com/docs/manual/reference/method/db.collection.explain/
- `db.collection.update()`: https://www.mongodb.com/docs/manual/reference/method/db.collection.update/
- Explain results: https://www.mongodb.com/docs/manual/reference/explain-results/
- Text index: https://www.mongodb.com/docs/manual/core/indexes/index-types/index-text/
- Unique index: https://www.mongodb.com/docs/manual/core/index-unique/
