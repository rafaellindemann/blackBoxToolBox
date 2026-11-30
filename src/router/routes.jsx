import { createBrowserRouter, Navigate } from "react-router-dom"; 
import TekTools from "../pages/TekTools";
import Timers from "../pages/Timers";
import App from "../App";
import DinoNameGenerator from "../pages/DinoNameGenerator";
import DecayTimers from "../pages/DecayTimers";
import StatusMix from "../pages/StatusMix";
import Tekgrams from "../pages/Tekgrams";
import ColorTracker from "../pages/ColorTracker";

const router = createBrowserRouter([
  {
    path: '/',
    element: <App />,
    children: [
      { path: "/tektools", element: <TekTools /> },
      { path: "/timers", element: <Timers /> },
      { path: "/", element: <StatusMix /> },
      { path: "/tekgrams", element: <Tekgrams /> },
      { path: "/decaytimers", element: <DecayTimers /> },
      { path: "/dinonamegenerator", element: <DinoNameGenerator /> },
      { path: "/conversor", element: <Navigate replace to="/tektools" /> },
      { path: "/pagador", element: <Navigate replace to="/tektools" /> },
      { path: "/tradutor", element: <Navigate replace to="/tektools" /> },
      { path: "/imprinttimers", element: <Navigate replace to="/timers" /> },
      { path: "/color-tracker", element: <ColorTracker /> },
    ],
  },
]);

export default router;


