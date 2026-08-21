const asyncHandler = require('../utils/asyncHandler');
const ApiError = require('../utils/ApiError');
const Product = require('../models/Product');
const Category = require('../models/Category');

// @desc    Create product
// @route   POST /api/products
// @access  Private/Admin
const createProduct = asyncHandler(async (req, res) => {
  const category = await Category.findById(req.body.category);
  if (!category) throw new ApiError(400, 'Category not found');

  const product = await Product.create(req.body);
  res.status(201).json({ success: true, data: product });
});

// @desc    Update product
// @route   PUT /api/products/:id
// @access  Private/Admin
const updateProduct = asyncHandler(async (req, res) => {
  if (req.body.category) {
    const category = await Category.findById(req.body.category);
    if (!category) throw new ApiError(400, 'Category not found');
  }

  const product = await Product.findByIdAndUpdate(req.params.id, req.body, {
    new: true,
    runValidators: true,
  });
  if (!product) throw new ApiError(404, 'Product not found');

  res.json({ success: true, data: product });
});

// @desc    Delete product
// @route   DELETE /api/products/:id
// @access  Private/Admin
const deleteProduct = asyncHandler(async (req, res) => {
  const product = await Product.findByIdAndDelete(req.params.id);
  if (!product) throw new ApiError(404, 'Product not found');
  res.json({ success: true, message: 'Product deleted' });
});

// @desc    Get single product
// @route   GET /api/products/:id
// @access  Public
const getProduct = asyncHandler(async (req, res) => {
  const product = await Product.findById(req.params.id).populate('category', 'name slug');
  if (!product) throw new ApiError(404, 'Product not found');
  res.json({ success: true, data: product });
});

/**
 * Resolves a category id to the full list of ids to search against:
 * the category itself plus every descendant (via the materialized `ancestors` path).
 */
const resolveCategoryIds = async (categoryId) => {
  const descendants = await Category.find({ ancestors: categoryId }).select('_id');
  return [categoryId, ...descendants.map((d) => String(d._id))];
};

// @desc    List/search products (customer-facing + admin listing)
// @route   GET /api/products
// @access  Public
const listProducts = asyncHandler(async (req, res) => {
  const {
    search,
    category,
    minPrice,
    maxPrice,
    sortBy = 'createdAt',
    order = 'desc',
    page = 1,
    limit = 20,
    status,
  } = req.query;

  const filter = {};

  // Public listing only shows active products unless an admin explicitly filters
  if (status) filter.status = status;
  else if (!req.user || req.user.role !== 'admin') filter.status = 'active';

  if (search) {
    filter.$text = { $search: search };
  }

  if (category) {
    const categoryIds = await resolveCategoryIds(category);
    filter.category = { $in: categoryIds };
  }

  if (minPrice || maxPrice) {
    filter.price = {};
    if (minPrice) filter.price.$gte = Number(minPrice);
    if (maxPrice) filter.price.$lte = Number(maxPrice);
  }

  const sortOrder = order === 'asc' ? 1 : -1;
  const allowedSortFields = ['price', 'createdAt', 'name', 'stock'];
  const sortField = allowedSortFields.includes(sortBy) ? sortBy : 'createdAt';

  const skip = (Number(page) - 1) * Number(limit);

  const [products, total] = await Promise.all([
    Product.find(filter)
      .populate('category', 'name slug')
      .sort({ [sortField]: sortOrder })
      .skip(skip)
      .limit(Number(limit)),
    Product.countDocuments(filter),
  ]);

  res.json({
    success: true,
    data: products,
    pagination: { total, page: Number(page), limit: Number(limit), pages: Math.ceil(total / limit) },
  });
});

module.exports = { createProduct, updateProduct, deleteProduct, getProduct, listProducts };
