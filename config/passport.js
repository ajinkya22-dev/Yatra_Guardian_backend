const passport = require("passport");
const GoogleStrategy = require("passport-google-oauth20").Strategy;
const MicrosoftStrategy = require("passport-microsoft").Strategy;
const User = require("../models/User");

// Build absolute callback URLs to avoid redirect_uri_mismatch
const BASE_URL = process.env.BASE_URL || "http://localhost:5000";
const GOOGLE_CALLBACK = `${BASE_URL}/api/auth/google/callback`;
const MICROSOFT_CALLBACK = `${BASE_URL}/api/auth/microsoft/callback`;

if (process.env.NODE_ENV !== "test") {
  console.log("[OAuth] Google callback URL:", GOOGLE_CALLBACK);
  console.log("[OAuth] Microsoft callback URL:", MICROSOFT_CALLBACK);
}

// ✅ Google Strategy
passport.use(
  new GoogleStrategy(
    {
      clientID: process.env.GOOGLE_CLIENT_ID,
      clientSecret: process.env.GOOGLE_CLIENT_SECRET,
      callbackURL: GOOGLE_CALLBACK,
    },
    async (accessToken, refreshToken, profile, done) => {
      try {
        let user = await User.findByEmail(profile.emails[0].value);
        if (!user) {
          user = await User.create({
            name: profile.displayName,
            email: profile.emails[0].value,
            googleId: profile.id,
          });
        }
        return done(null, user);
      } catch (err) {
        return done(err, null);
      }
    }
  )
);


passport.use(
  new MicrosoftStrategy(
    {
      clientID: process.env.MICROSOFT_CLIENT_ID,
      clientSecret: process.env.MICROSOFT_CLIENT_SECRET,
      callbackURL: MICROSOFT_CALLBACK,
      tenant: "common",
      scope: ["openid", "profile", "email", "User.Read"],
    },
    async (accessToken, refreshToken, profile, done) => {
      try {
        const primaryEmail =
          (profile.emails && profile.emails[0] && profile.emails[0].value) ||
          (profile._json &&
            (profile._json.mail || profile._json.userPrincipalName));

        if (!primaryEmail) {
          console.error("[OAuth][Microsoft] No email found in profile");
          return done(new Error("Email not returned from Microsoft profile"));
        }

        let user = await User.findByEmail(primaryEmail);
        if (!user) {
          user = await User.create({
            name: profile.displayName || primaryEmail.split("@")[0],
            email: primaryEmail,
            microsoftId: profile.id,
          });
        }
        return done(null, user);
      } catch (err) {
        console.error("[OAuth][Microsoft] Verify callback error:", err);
        return done(err, null);
      }
    }
  )
);

// Serialize & Deserialize (not used if session=false, but safe to include)
passport.serializeUser((user, done) => done(null, user.id));
passport.deserializeUser((id, done) => User.findById(id, done));

module.exports = passport;
