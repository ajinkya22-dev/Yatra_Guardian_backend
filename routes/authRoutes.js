const express = require("express");
const passport = require("passport");
const { signup, login, oauthCallback } = require("../controllers/authController");

const router = express.Router();

// Normal signup/login
router.post("/signup", signup);
router.post("/login", login);

// ✅ Google authentication routes
const googleScopes = ["openid", "profile", "email"];

router.get(
  "/google",
  (req, res, next) => {
    console.log("[OAuth][Google] /api/auth/google hit. Initiating auth...");
    next();
  },
  passport.authenticate("google", { scope: googleScopes, session: false })
);

router.get(
  "/google/callback",
  passport.authenticate("google", { failureRedirect: "/login", session: false }),
  oauthCallback
);

// ✅ Microsoft authentication routes
router.get(
  "/microsoft",
  passport.authenticate("microsoft", { session: false })
);

router.get(
  "/microsoft/callback",
  passport.authenticate("microsoft", {
    failureRedirect: "/login",
    session: false,
  }),
  oauthCallback
);

module.exports = router;
