import FlashSale from '../models/FlashSale';

/**
 * Tự động ghi đè giá sách nếu đang có Flash Sale diễn ra.
 * Hàm này có thể nhận vào một mảng các Books, hoặc một mảng các phần tử chứa bookId (ví dụ: cart.items).
 * 
 * @param items Mảng các đối tượng chứa thông tin sách
 * @param getBookFn Hàm trích xuất đối tượng sách từ mỗi item (mặc định item chính là sách)
 */
export async function applyFlashSale(items: any[], getBookFn: (item: any) => any = (item) => item) {
  if (!items || items.length === 0) return items;
  
  const now = new Date();
  const activeSale = await FlashSale.findOne({
    isActive: true,
    startTime: { $lte: now },
    endTime: { $gte: now },
  });
  
  if (!activeSale) return items;
  
  const saleMap = new Map();
  for (const saleItem of activeSale.items) {
    const saleItemData = (saleItem as any).toObject ? (saleItem as any).toObject() : saleItem;
    if (
      saleItemData.quantityLimit != null &&
      (saleItemData.soldCount || 0) >= saleItemData.quantityLimit
    ) {
      continue;
    }

    saleMap.set(saleItem.bookId.toString(), {
      ...saleItemData,
      flashSaleId: activeSale._id,
    });
  }

  return items.map(item => {
    const book = getBookFn(item);
    if (!book || !book._id) return item;
    
    const saleItem = saleMap.get(book._id.toString());
    if (saleItem) {
      book.finalPrice = saleItem.salePrice;
      if (book.listPrice > 0) {
        book.discountPercent = Math.round(((book.listPrice - saleItem.salePrice) / book.listPrice) * 100);
      }
      book.isFlashSale = true;
      book.flashSaleId = saleItem.flashSaleId;
    }
    return item;
  });
}
