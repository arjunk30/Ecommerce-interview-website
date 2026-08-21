const { body, param } = require('express-validator');

const createCategoryValidator = [
  body('name').trim().notEmpty().withMessage('Name is required'),
  body('parent').optional({ nullable: true }).isMongoId().withMessage('Invalid parent category id'),
];

const updateCategoryValidator = [
  param('id').isMongoId().withMessage('Invalid category id'),
  body('name').optional().trim().notEmpty().withMessage('Name cannot be empty'),
  body('parent').optional({ nullable: true }).isMongoId().withMessage('Invalid parent category id'),
];

module.exports = { createCategoryValidator, updateCategoryValidator };
