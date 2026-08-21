const mongoose = require('mongoose');
const asyncHandler = require('../utils/asyncHandler');
const ApiError = require('../utils/ApiError');
const Order = require('../models/Order');
const Product = require('../models/Product');

// @desc    Place an order
// @route   POST /api/orders
// @access  Private/Customer
const createOrder = asyncHandler(async (req, res) => {
  const { items, shippingAddress } = req.body;

  // Use a transaction when the deployment supports it (replica set / mongos).
  // Falls back to a non-transactional path on standalone MongoDB instances,
  // which is common in local dev/test environments.
  const session = await mongoose.startSession();
  let useTransaction = true;
  try {
    session.startTransaction();
  } catch (e) {
    useTransaction = false;
  }

  try {
    const orderItems = [];
    let totalAmount = 0;

    for (const { product: productId, quantity } of items) {
      const query = Product.findById(productId);
      const product = useTransaction ? await query.session(session) : await query;

      if (!product) throw new ApiError(404, `Product not found: ${productId}`);
      if (product.status !== 'active') throw new ApiError(400, `Product is not available: ${product.name}`);
      if (product.stock < quantity) {
        throw new ApiError(400, `Insufficient stock for '${product.name}'. Available: ${product.stock}`);
      }

      const unitPrice = product.salePrice != null ? product.salePrice : product.price;
      const subtotal = unitPrice * quantity;
      totalAmount += subtotal;

      orderItems.push({
        product: product._id,
        name: product.name,
        sku: product.sku,
        quantity,
        price: unitPrice,
        subtotal,
      });

      // Atomic conditional decrement guards against race conditions between
      // stock-check and stock-update even outside a transaction.
      const updateQuery = Product.updateOne(
        { _id: product._id, stock: { $gte: quantity } },
        { $inc: { stock: -quantity } }
      );
      const updateResult = useTransaction ? await updateQuery.session(session) : await updateQuery;

      if (updateResult.matchedCount === 0) {
        throw new ApiError(400, `Insufficient stock for '${product.name}' (concurrent order conflict)`);
      }
    }

    const [order] = await Order.create(
      [
        {
          user: req.user._id,
          items: orderItems,
          totalAmount,
          shippingAddress,
          status: 'Pending',
        },
      ],
      useTransaction ? { session } : {}
    );

    if (useTransaction) await session.commitTransaction();
    session.endSession();

    res.status(201).json({ success: true, data: order });
  } catch (err) {
    if (useTransaction) {
      try {
        await session.abortTransaction();
      } catch (_) {}
    }
    session.endSession();
    throw err;
  }
});

// @desc    Get logged-in customer's own orders
// @route   GET /api/orders/my
// @access  Private/Customer
const getMyOrders = asyncHandler(async (req, res) => {
  const { page = 1, limit = 20 } = req.query;
  const skip = (Number(page) - 1) * Number(limit);

  const [orders, total] = await Promise.all([
    Order.find({ user: req.user._id }).sort({ createdAt: -1 }).skip(skip).limit(Number(limit)),
    Order.countDocuments({ user: req.user._id }),
  ]);

  res.json({ success: true, data: orders, pagination: { total, page: Number(page), pages: Math.ceil(total / limit) } });
});

// @desc    Get a single order (owner or admin only)
// @route   GET /api/orders/:id
// @access  Private
const getOrder = asyncHandler(async (req, res) => {
  const order = await Order.findById(req.params.id).populate('user', 'name email');
  if (!order) throw new ApiError(404, 'Order not found');

  const isOwner = String(order.user._id) === String(req.user._id);
  if (!isOwner && req.user.role !== 'admin') {
    throw new ApiError(403, 'You are not authorized to view this order');
  }

  res.json({ success: true, data: order });
});

// @desc    List all orders (admin), optional status filter
// @route   GET /api/orders
// @access  Private/Admin
const listAllOrders = asyncHandler(async (req, res) => {
  const { status, page = 1, limit = 20 } = req.query;
  const filter = {};
  if (status) filter.status = status;

  const skip = (Number(page) - 1) * Number(limit);
  const [orders, total] = await Promise.all([
    Order.find(filter).populate('user', 'name email').sort({ createdAt: -1 }).skip(skip).limit(Number(limit)),
    Order.countDocuments(filter),
  ]);

  res.json({ success: true, data: orders, pagination: { total, page: Number(page), pages: Math.ceil(total / limit) } });
});

// @desc    Update order status (admin)
// @route   PATCH /api/orders/:id/status
// @access  Private/Admin
const updateOrderStatus = asyncHandler(async (req, res) => {
  const { status } = req.body;

  const order = await Order.findById(req.params.id);
  if (!order) throw new ApiError(404, 'Order not found');

  const terminal = ['Delivered', 'Cancelled'];
  if (terminal.includes(order.status)) {
    throw new ApiError(400, `Order is already in a terminal state: ${order.status}`);
  }

  // If cancelling, restock the items
  if (status === 'Cancelled' && order.status !== 'Cancelled') {
    await Promise.all(
      order.items.map((item) => Product.updateOne({ _id: item.product }, { $inc: { stock: item.quantity } }))
    );
  }

  order.status = status;
  await order.save();

  res.json({ success: true, data: order });
});

module.exports = { createOrder, getMyOrders, getOrder, listAllOrders, updateOrderStatus };
