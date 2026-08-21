const express = require('express');
const router = express.Router();
const {
  createProduct,
  updateProduct,
  deleteProduct,
  getProduct,
  listProducts,
} = require('../controllers/productController');
const { createProductValidator, updateProductValidator } = require('../validators/productValidators');
const validate = require('../middleware/validate');
const { protect, authorize } = require('../middleware/auth');

// Optional auth: attaches req.user if a valid token is present, without requiring it.
const optionalAuth = (req, res, next) => {
  if (!req.headers.authorization) return next();
  require('../middleware/auth').protect(req, res, next);
};

router.get('/', optionalAuth, listProducts);
router.get('/:id', getProduct);

router.post('/', protect, authorize('admin'), createProductValidator, validate, createProduct);
router.put('/:id', protect, authorize('admin'), updateProductValidator, validate, updateProduct);
router.delete('/:id', protect, authorize('admin'), deleteProduct);

module.exports = router;
