const express = require('express');
const router = express.Router();
const blockchainController = require('../controllers/blockchainController');
const authMiddleware = require('../middleware/authMiddleware');

router.post('/register-tourist', authMiddleware, blockchainController.registerTourist);
router.post('/add-itinerary-event', authMiddleware, blockchainController.addItineraryEvent);
router.get('/get-tourist/:touristId', authMiddleware, blockchainController.getTouristData);

module.exports = router;
