const mongoose = require('mongoose');

/**
 * Multi-level category tree.
 * We store `parent` (direct parent ref) plus a materialized `ancestors` array
 * (ordered root -> immediate parent) and `level`. This lets us:
 *  - support unlimited nesting depth
 *  - fetch the full subtree of any category in a single query
 *    (Category.find({ ancestors: categoryId }))
 *  - build the full tree cheaply without recursive queries
 */
const categorySchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    slug: { type: String, required: true, trim: true, lowercase: true },
    description: { type: String, trim: true },
    parent: { type: mongoose.Schema.Types.ObjectId, ref: 'Category', default: null },
    ancestors: [{ type: mongoose.Schema.Types.ObjectId, ref: 'Category' }],
    level: { type: Number, default: 0 },
    isActive: { type: Boolean, default: true },
  },
  { timestamps: true }
);

categorySchema.index({ parent: 1 });
categorySchema.index({ ancestors: 1 });
categorySchema.index({ slug: 1, parent: 1 }, { unique: true });

module.exports = mongoose.model('Category', categorySchema);
