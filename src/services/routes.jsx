//This file contains the routes for the application. Each route is an object 
// with a path, name, and element to render.
//  The inNav property indicates whether the route should be 
// included in the navigation menu.
//How to add a new route:
// 1. Import the component for the new route at the top of this file.
// 2. Add a new object to the routes array with the following properties:

import WriterPage from './pages/WriterPage.jsx';
import AboutPage from './pages/AboutPage.jsx';

export const routes = [
  { path: '/', name: 'Writing desk', element: <WriterPage />, inNav: true },
  { path: '/about', name: 'About', element: <AboutPage />, inNav: true },
];