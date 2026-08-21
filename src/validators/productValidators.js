const { body, param } = require('express-validator');

const createProductValidator = [
  body('name').trim().notEmpty().withMessage('Name is required'),
  body('sku').trim().notEmpty().withMessage('SKU is required'),
  body('price').isFloat({ min: 0 }).withMessage('Price must be a positive number'),
  body('salePrice').optional().isFloat({ min: 0 }).withMessage('Sale price must be a positive number'),
  body('stock').isInt({ min: 0 }).withMessage('Stock must be a non-negative integer'),
  body('category').isMongoId().withMessage('Valid category id is required'),
  body('status').optional().isIn(['active', 'inactive']),
];

const updateProductValidator = [
  param('id').isMongoId().withMessage('Invalid product id'),
  body('price').optional().isFloat({ min: 0 }),
  body('salePrice').optional().isFloat({ min: 0 }),
  body('stock').optional().isInt({ min: 0 }),
  body('category').optional().isMongoId(),
  body('status').optional().isIn(['active', 'inactive']),
];

module.exports = { createProductValidator, updateProductValidator };
