
import express from 'express';
import { isAllowedFrontendOrigin } from '../../config/browser.ts';

const router = express.Router();
import Signup from './signup.controller.ts';
import LogOut from './logout.controller.ts';
import Login from './login.controller.ts';
import { newRefresh } from './refresh-session.controller.ts';
import { authenticate } from '../../middleware/authenticate.ts';
import getAllMember from './list-users.controller.ts';
import updateProfile from './update-profile.controller.ts';

router.use((req, res, next) => {
  if (req.method !== 'POST') return next();

  // Cookie-authenticated requests can reach the server even when CORS blocks the response.
  res.set('Cache-Control', 'no-store');
  const origin = req.get('Origin');
  if (!isAllowedFrontendOrigin(origin) || (origin === undefined && req.get('Sec-Fetch-Site') === 'cross-site')) {
    res.status(403).json({ success: false, error: { code: 'ORIGIN_NOT_ALLOWED', message: 'Origin not allowed', status: 403 } });
    return;
  }
  next();
});

router.post('/Signup', Signup);
router.post('/Login', Login);
router.post('/LogOut', LogOut);

// Aliases and refresh endpoints
router.post('/signup', Signup);
router.post('/login', Login);
router.post('/logout', LogOut);
router.post('/refreshPoint', newRefresh);
router.post('/refresh', newRefresh);


router.get('/getAllUsers' , authenticate , getAllMember);
router.patch('/profile', authenticate, updateProfile);
export default router;
