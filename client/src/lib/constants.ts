export const TIER_LABELS: Record<string, string> = {
  than_thiet: 'Thân Thiết',
  bac: 'Bạc',
  vang: 'Vàng',
  kim_cuong: 'Kim Cương',
};

export const TIER_COLORS: Record<string, string> = {
  than_thiet: 'text-gray-400',
  bac: 'text-slate-400',
  vang: 'text-yellow-400',
  kim_cuong: 'text-cyan-400',
};

export const ORDER_STATUS_LABELS: Record<string, string> = {
  pending: 'Chờ xác nhận',
  prepare_to_deliver: 'Đang chuẩn bị',
  delivering: 'Đang giao',
  successful_delivery: 'Đã giao',
  unsuccessful_delivery: 'Giao thất bại',
  canceled: 'Đã hủy',
  returned: 'Đã trả hàng',
};

export const ORDER_STATUS_COLORS: Record<string, string> = {
  pending: 'bg-yellow-500/20 text-yellow-400',
  prepare_to_deliver: 'bg-blue-500/20 text-blue-400',
  delivering: 'bg-indigo-500/20 text-indigo-400',
  successful_delivery: 'bg-green-500/20 text-green-400',
  unsuccessful_delivery: 'bg-orange-500/20 text-orange-400',
  canceled: 'bg-red-500/20 text-red-400',
  returned: 'bg-gray-500/20 text-gray-400',
};

export const formatPrice = (price: number) =>
  new Intl.NumberFormat('vi-VN', { style: 'currency', currency: 'VND' }).format(price);

export const formatDate = (date: string | Date) =>
  new Intl.DateTimeFormat('vi-VN', { day: '2-digit', month: '2-digit', year: 'numeric' }).format(new Date(date));

export const BOOK_IMAGE_FALLBACK =
  "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='200' height='300' viewBox='0 0 200 300'%3E%3Crect width='200' height='300' fill='%23e5e7eb'/%3E%3Crect x='48' y='70' width='104' height='140' rx='8' fill='%23ffffff' stroke='%239ca3af' stroke-width='4'/%3E%3Cpath d='M70 98h60M70 122h60M70 146h42' stroke='%236b7280' stroke-width='6' stroke-linecap='round'/%3E%3Ctext x='100' y='245' text-anchor='middle' font-family='Arial,sans-serif' font-size='18' fill='%231f2937'%3EBook%3C/text%3E%3C/svg%3E";
