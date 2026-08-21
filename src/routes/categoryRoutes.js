const express = require('express');
const router = express.Router();
const {
  createCategory,
  updateCategory,
  listCategories,
  getCategoryTree,
  deleteCategory,
} = require('../controllers/categoryController');
const { createCategoryValidator, updateCategoryValidator } = require('../validators/categoryValidators');
const validate = require('../middleware/validate');
const { protect, authorize } = require('../middleware/auth');

router.get('/tree', getCategoryTree);
router.get('/', listCategories);

router.post('/', protect, authorize('admin'), createCategoryValidator, validate, createCategory);
router.put('/:id', protect, authorize('admin'), updateCategoryValidator, validate, updateCategory);
router.delete('/:id', protect, authorize('admin'), deleteCategory);

module.exports = router;
