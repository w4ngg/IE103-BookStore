import mongoose from 'mongoose';
import Category from '../models/Category';

export const normalizeCategoryPreferenceIds = async (
  preferences: unknown,
  required = false
): Promise<string[]> => {
  if (preferences === undefined || preferences === null) {
    if (required) throw new Error('Vui lòng chọn ít nhất 1 sở thích');
    return [];
  }

  if (!Array.isArray(preferences)) {
    throw new Error('Sở thích phải là danh sách danh mục');
  }

  const ids = [...new Set(
    preferences
      .map(pref => typeof pref === 'string' ? pref.trim() : '')
      .filter(Boolean)
  )];

  if (required && ids.length === 0) {
    throw new Error('Vui lòng chọn ít nhất 1 sở thích');
  }

  if (ids.length > 5) {
    throw new Error('Chỉ được chọn tối đa 5 sở thích');
  }

  if (ids.some(id => !mongoose.isValidObjectId(id))) {
    throw new Error('Danh mục sở thích không hợp lệ');
  }

  const activeCategoriesCount = await Category.countDocuments({
    _id: { $in: ids },
    isActive: true,
  });

  if (activeCategoriesCount !== ids.length) {
    throw new Error('Danh mục sở thích không tồn tại hoặc đã bị ẩn');
  }

  return ids;
};
