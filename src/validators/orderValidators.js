const { body, param } = require('express-validator');
const Order = require('../models/Order');

const createOrderValidator = [
  body('items').isArray({ min: 1 }).withMessage('Order must contain at least one item'),
  body('items.*.product').isMongoId().withMessage('Valid product id is required for each item'),
  body('items.*.quantity').isInt({ min: 1 }).withMessage('Quantity must be at least 1'),
];

const updateOrderStatusValidator = [
  param('id').isMongoId().withMessage('Invalid order id'),
  body('status').isIn(Order.STATUSES).withMessage(`Status must be one of: ${Order.STATUSES.join(', ')}`),
];

module.exports = { createOrderValidator, updateOrderStatusValidator };
