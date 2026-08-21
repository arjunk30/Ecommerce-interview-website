const mongoose = require('mongoose');
const asyncHandler = require('../utils/asyncHandler');
const ApiError = require('../utils/ApiError');
const Category = require('../models/Category');
const Product = require('../models/Product');

const slugify = (str) =>
  str
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)/g, '');

/**
 * Recomputes ancestors/level for a category and cascades the change down to
 * every descendant, so the materialized path stays correct after a re-parent.
 */
const cascadeUpdateDescendants = async (categoryId) => {
  const root = await Category.findById(categoryId);
  // Sort by level ascending so a parent is always recomputed before its children
  const descendants = await Category.find({ ancestors: categoryId }).sort({ level: 1 });

  // Build a quick lookup so we can recompute each descendant's ancestor chain
  const byId = new Map();
  byId.set(String(root._id), root);
  descendants.forEach((d) => byId.set(String(d._id), d));

  for (const node of descendants) {
    const parentNode = byId.get(String(node.parent));
    if (!parentNode) continue;
    node.ancestors = [...parentNode.ancestors, parentNode._id];
    node.level = parentNode.level + 1;
    await node.save();
  }
};

// @desc    Create category
// @route   POST /api/categories
// @access  Private/Admin
const createCategory = asyncHandler(async (req, res) => {
  const { name, description, parent } = req.body;

  let ancestors = [];
  let level = 0;

  if (parent) {
    const parentCategory = await Category.findById(parent);
    if (!parentCategory) throw new ApiError(400, 'Parent category not found');
    ancestors = [...parentCategory.ancestors, parentCategory._id];
    level = parentCategory.level + 1;
  }

  const category = await Category.create({
    name,
    slug: slugify(name),
    description,
    parent: parent || null,
    ancestors,
    level,
  });

  res.status(201).json({ success: true, data: category });
});

// @desc    Update category (name/description/parent)
// @route   PUT /api/categories/:id
// @access  Private/Admin
const updateCategory = asyncHandler(async (req, res) => {
  const { id } = req.params;
  const { name, description, parent } = req.body;

  const category = await Category.findById(id);
  if (!category) throw new ApiError(404, 'Category not found');

  if (parent !== undefined) {
    if (parent === null || parent === '') {
      category.parent = null;
      category.ancestors = [];
      category.level = 0;
    } else {
      if (parent === id) {
        throw new ApiError(400, 'A category cannot be its own parent');
      }
      const newParent = await Category.findById(parent);
      if (!newParent) throw new ApiError(400, 'Parent category not found');

      // Prevent circular relationship: new parent cannot be a descendant of this category
      const isDescendant = newParent.ancestors.some((a) => String(a) === String(id));
      if (isDescendant) {
        throw new ApiError(400, 'Cannot set a descendant category as the parent (circular relationship)');
      }

      category.parent = newParent._id;
      category.ancestors = [...newParent.ancestors, newParent._id];
      category.level = newParent.level + 1;
    }
  }

  if (name) {
    category.name = name;
    category.slug = slugify(name);
  }
  if (description !== undefined) category.description = description;

  await category.save();

  // If parent changed, cascade the new ancestor path down to all descendants
  if (parent !== undefined) {
    await cascadeUpdateDescendants(category._id);
  }

  res.json({ success: true, data: category });
});

// @desc    List categories (flat, optionally filtered by parent)
// @route   GET /api/categories
// @access  Public
const listCategories = asyncHandler(async (req, res) => {
  const { parent } = req.query;
  const filter = {};
  if (parent === 'null' || parent === 'root') filter.parent = null;
  else if (parent) filter.parent = parent;

  const categories = await Category.find(filter).sort({ name: 1 });
  res.json({ success: true, data: categories });
});

// @desc    Get full category hierarchy/tree
// @route   GET /api/categories/tree
// @access  Public
const getCategoryTree = asyncHandler(async (req, res) => {
  const categories = await Category.find().sort({ level: 1, name: 1 }).lean();

  const map = new Map();
  categories.forEach((c) => map.set(String(c._id), { ...c, children: [] }));

  const tree = [];
  categories.forEach((c) => {
    const node = map.get(String(c._id));
    if (c.parent) {
      const parentNode = map.get(String(c.parent));
      if (parentNode) parentNode.children.push(node);
    } else {
      tree.push(node);
    }
  });

  res.json({ success: true, data: tree });
});

// @desc    Delete category
// @route   DELETE /api/categories/:id
// @access  Private/Admin
const deleteCategory = asyncHandler(async (req, res) => {
  const { id } = req.params;

  const hasChildren = await Category.exists({ parent: id });
  if (hasChildren) {
    throw new ApiError(400, 'Cannot delete a category that has subcategories. Delete or move them first.');
  }

  const hasProducts = await Product.exists({ category: id });
  if (hasProducts) {
    throw new ApiError(400, 'Cannot delete a category that has products assigned to it.');
  }

  const category = await Category.findByIdAndDelete(id);
  if (!category) throw new ApiError(404, 'Category not found');

  res.json({ success: true, message: 'Category deleted' });
});

module.exports = { createCategory, updateCategory, listCategories, getCategoryTree, deleteCategory };
