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
    
    // Store redirect_uri in session for callback use
    if (req.query.redirect_uri) {
      req.session.redirectUri = req.query.redirect_uri;
      console.log("[OAuth][Google] Stored redirect URI:", req.query.redirect_uri);
    }
    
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
  (req, res, next) => {
    console.log("[OAuth][Microsoft] /api/auth/microsoft hit. Initiating auth...");
    
    // Store redirect_uri in session for callback use
    if (req.query.redirect_uri) {
      req.session.redirectUri = req.query.redirect_uri;
      console.log("[OAuth][Microsoft] Stored redirect URI:", req.query.redirect_uri);
    }
    
    next();
  },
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
