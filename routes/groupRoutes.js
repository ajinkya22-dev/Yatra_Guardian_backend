const express = require('express');
const { createGroup, addMember } = require('../controllers/groupController');
const router = express.Router();

router.post('/', createGroup);
router.post('/:groupId/add-member', addMember);

module.exports = router;