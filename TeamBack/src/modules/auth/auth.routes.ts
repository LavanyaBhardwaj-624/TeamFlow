
import express from 'express';

const router = express.Router();
import Signup from './signup.controller.ts';
import LogOut from './logout.controller.ts';
import Login from './login.controller.ts';
import { newRefresh } from './refresh-session.controller.ts';
import { authenticate } from '../../middleware/authenticate.ts';
import getAllMember from './list-users.controller.ts';
import updateProfile from './update-profile.controller.ts';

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
