const express = require('express');
const router = express.Router();
const { listUsers, getUser, setUserStatus } = require('../controllers/userController');
const { protect, authorize } = require('../middleware/auth');

router.use(protect, authorize('admin'));

router.get('/', listUsers);
router.get('/:id', getUser);
router.patch('/:id/status', setUserStatus);

module.exports = router;
