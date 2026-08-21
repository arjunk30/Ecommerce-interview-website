# E-commerce REST API

Node.js + Express + MongoDB (Mongoose) backend for a basic e-commerce application,
with JWT authentication, role-based authorization, multi-level (unlimited depth)
categories, product catalog, and order/stock management.

## Tech Stack

- Node.js, Express.js
- MongoDB with Mongoose ODM
- JWT (jsonwebtoken) authentication
- bcryptjs for password hashing
- express-validator for request validation
- helmet, cors, express-mongo-sanitize, express-rate-limit for security
- morgan for request logging

## Project Structure

```
src/
  config/db.js            MongoDB connection
  models/                 Mongoose schemas (User, Category, Product, Order)
  middleware/              auth (JWT + role guard), validate, centralized errorHandler
  validators/              express-validator rule chains per resource
  controllers/              business logic per resource
  routes/                  route definitions, wired to controllers
  utils/                   ApiError, asyncHandler, generateToken, seedAdmin
  app.js                   Express app setup (middleware + route mounting)
server.js                  entry point (DB connect + listen)
```

## Setup & Run

```bash
npm install
cp .env.example .env
# edit .env: set MONGO_URI and a strong JWT_SECRET

npm run dev        # nodemon, for local development
npm start          # production start

# create the first admin user (public registration always creates 'customer' role)
npm run seed:admin -- "Admin Name" admin@example.com StrongPass123
```

Requires a running MongoDB instance (local or Atlas). Order creation uses
MongoDB transactions when available (replica set/mongos); on a standalone
instance it automatically falls back to a non-transactional path that still
uses an atomic conditional `$inc` on stock to prevent overselling under
concurrent requests.

## Auth

All protected routes expect `Authorization: Bearer <token>`. Get a token via
`POST /api/auth/register` or `POST /api/auth/login`.

## API Overview

### Auth
| Method | Route | Access |
|---|---|---|
| POST | /api/auth/register | Public |
| POST | /api/auth/login | Public |
| GET | /api/auth/me | Private |
| PUT | /api/auth/me | Private |

### Users (Admin)
| Method | Route | Access |
|---|---|---|
| GET | /api/users | Admin |
| GET | /api/users/:id | Admin |
| PATCH | /api/users/:id/status | Admin (body: `{ "isActive": true|false }`) |

### Categories
| Method | Route | Access |
|---|---|---|
| GET | /api/categories/tree | Public – full nested hierarchy |
| GET | /api/categories?parent=<id\|root> | Public – flat list, optional parent filter |
| POST | /api/categories | Admin (body: `{ name, description?, parent? }`) |
| PUT | /api/categories/:id | Admin (can re-parent; validates against circular refs) |
| DELETE | /api/categories/:id | Admin (blocked if it has subcategories or products) |

**Multi-level design**: each category stores `parent`, plus a materialized
`ancestors` array and `level`. This supports unlimited depth, makes
"give me this category + all descendants" a single indexed query
(`Category.find({ ancestors: id })`), and lets `/tree` build the full
hierarchy in one query + in-memory assembly (no recursive DB calls).
Re-parenting cascades the new ancestor path to all descendants, and
setting a category's own descendant as its new parent is rejected.

### Products
| Method | Route | Access |
|---|---|---|
| GET | /api/products?search=&category=&minPrice=&maxPrice=&sortBy=&order=&page=&limit= | Public |
| GET | /api/products/:id | Public |
| POST | /api/products | Admin |
| PUT | /api/products/:id | Admin |
| DELETE | /api/products/:id | Admin |

Filtering by `category` includes products in that category **and all of its
descendant categories** (resolved via the `ancestors` path). Non-admins only
ever see `status: active` products.

### Orders
| Method | Route | Access |
|---|---|---|
| POST | /api/orders | Customer (body: `{ items: [{ product, quantity }], shippingAddress? }`) |
| GET | /api/orders/my | Customer – own orders only |
| GET | /api/orders/:id | Owner or Admin |
| GET | /api/orders?status= | Admin – all orders |
| PATCH | /api/orders/:id/status | Admin (body: `{ status }`, one of Pending/Confirmed/Processing/Shipped/Delivered/Cancelled) |

Prices and totals are always computed server-side from the current product
price (never trusted from the client). Stock is checked and decremented
atomically per item; cancelling an order restocks its items.

## Error Format

```json
{ "success": false, "message": "...", "errors": [ "..." ] }
```

## Testing

- `Ecommerce-API.postman_collection.json` — importable Postman collection
  covering every endpoint above, with a `{{baseUrl}}` variable and auto-saved
  `{{adminToken}}` / `{{customerToken}}` from the login responses.

## Notes / Bonus items not fully implemented

Given the timeline, unit/integration tests, Docker setup, and Swagger/OpenAPI
docs were left out in favor of the Postman collection; happy to add these on
request. Rate limiting, request logging (morgan), and indexing on
frequently-queried fields (category, price, status, text search on
name/description) are included.
