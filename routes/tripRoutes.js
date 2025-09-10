const express = require('express');
const { createTrip, listUserTrips, addUserToTrip, addItineraryEvent, completeTrip, scanTrip } = require('../controllers/tripController');
const router = express.Router();

router.post('/', createTrip);
router.get('/user/:userId', listUserTrips);
router.post('/:tripId/add-user', addUserToTrip);
router.post('/:tripId/event', addItineraryEvent);
router.post('/:tripId/complete', completeTrip);
router.get('/scan/:touristId', scanTrip);

module.exports = router;
