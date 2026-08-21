const express = require('express');
const router = express.Router();
const {
  createOrder,
  getMyOrders,
  getOrder,
  listAllOrders,
  updateOrderStatus,
} = require('../controllers/orderController');
const { createOrderValidator, updateOrderStatusValidator } = require('../validators/orderValidators');
const validate = require('../middleware/validate');
const { protect, authorize } = require('../middleware/auth');

router.use(protect);

router.post('/', createOrderValidator, validate, createOrder);
router.get('/my', getMyOrders);
router.get('/', authorize('admin'), listAllOrders);
router.get('/:id', getOrder);
router.patch('/:id/status', authorize('admin'), updateOrderStatusValidator, validate, updateOrderStatus);

module.exports = router;
