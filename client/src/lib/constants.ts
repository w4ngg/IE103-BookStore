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
