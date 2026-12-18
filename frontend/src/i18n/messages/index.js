// Each file covers one part of the website. Format: 'English text': ['Hindi', 'Marathi'].
// {n}, {name} and similar placeholders are filled in by t(text, values).
import common from './common.js';
import auth from './auth.js';
import dashboard from './dashboard.js';
import courses from './courses.js';
import admin from './admin.js';
import server from './server.js';

export default { ...common, ...auth, ...dashboard, ...courses, ...admin, ...server };
