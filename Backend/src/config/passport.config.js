import passport from "passport";
import { Strategy as GoogleStrategy } from "passport-google-oauth20";
import User from "../modules/users/user.model.js";
import dotenv from "dotenv";
import { Strategy as JwtStrategy, ExtractJwt} from "passport-jwt";

dotenv.config();

passport.serializeUser((user, done) => {
done(null, user.id);
});

passport.deserializeUser(async (id, done) => {
try {
  const user = await User.findById(id);
  done(null, user);
} catch (err) {
  done(err, null);
}
});

passport.use(new GoogleStrategy(
{
  clientID: process.env.GOOGLE_CLIENT_ID,
  clientSecret: process.env.GOOGLE_CLIENT_SECRET,
  callbackURL: "http://localhost:8080/api/session/auth/google/callback"
},
async (accessToken, refreshToken, profile, done) => {
  try {
    const emailEntry = profile.emails?.find(email => email.value)?.value;
    const email = emailEntry?.trim().toLowerCase();
    if (!email || profile.emails?.some(item => item.value === emailEntry && item.verified === false)) {
      return done(null, false, { code: 'GOOGLE_EMAIL_UNVERIFIED' });
    }

    let user = await User.findOne({ googleId: profile.id });
    if (!user) {
      // Las nuevas cuentas se incorporan mediante una invitación de empresa.
      user = await User.findOne({ email });
      if (!user) return done(null, false, { code: 'GOOGLE_INVITATION_REQUIRED' });
      if (user.googleId && user.googleId !== profile.id) {
        return done(null, false, { code: 'GOOGLE_ACCOUNT_MISMATCH' });
      }
      user.googleId = profile.id;
      await user.save();
    }
    return done(null, user);
  } catch (error) {
    return done(error, null);
  }
}
));

passport.use('jwt', new JwtStrategy({
  jwtFromRequest: ExtractJwt.fromExtractors([
    (req) => req && req.cookies ? req.cookies['cookieToken'] : null
  ]),
  secretOrKey: process.env.JWT_SECRET
}, async (jwtPayload, done) => {
  try {
    const user = await User.findById(jwtPayload.id); // ejemplo
    if (user) return done(null, user);
    return done(null, false);
  } catch (err) {
    return done(err, false);
  }
}));
