import { Routes, Route } from "react-router-dom";

import Home from "../pages/Home";
import Login from "../pages/Login";
import Register from "../pages/Register";
import Profile from "../pages/Profile";
import EditProfile from "../pages/EditProfile";
import Explore from "../pages/Explore";
import Messages from "../pages/Messages";
import Notifications from "../pages/Notifications";
import Story from "../pages/Story";
import CreatePost from "../pages/CreatePost";
import NotFound from "../pages/NotFound";
import ForgotPassword from "../pages/ForgotPassword";
import ResetPassword from "../pages/ResetPassword";
import ChangePassword from "../pages/ChangePassword";
import PostDetail from "../pages/PostDetail";
import SavedPosts from "../pages/SavedPosts";
import Connections from "../pages/Connections";

import ProtectedRoute from "./ProtectedRoute";
import AppNavigation from "../components/AppNavigation";
import AppearanceProvider from "../context/AppearanceProvider";

const AppRoutes = () => {
  return (
    <AppearanceProvider>
    <div className="app-shell">
    <AppNavigation />
    <Routes>

      {/* Public Routes */}
      <Route path="/login" element={<Login />} />
      <Route path="/register" element={<Register />} />
      <Route path="/forgot-password" element={<ForgotPassword />} />
      <Route path="/reset-password" element={<ResetPassword />} />

      {/* Protected Routes */}
      <Route
        path="/change-password"
        element={<ProtectedRoute><ChangePassword /></ProtectedRoute>}
      />
      <Route
        path="/"
        element={
          <ProtectedRoute>
            <Home />
          </ProtectedRoute>
        }
      />

      <Route
        path="/saved"
        element={<ProtectedRoute><SavedPosts /></ProtectedRoute>}
      />
      <Route
        path="/post/:id"
        element={<ProtectedRoute><PostDetail /></ProtectedRoute>}
      />
      <Route
        path="/profile/:id/:relation"
        element={<ProtectedRoute><Connections /></ProtectedRoute>}
      />
      <Route
        path="/profile/:id"
        element={
          <ProtectedRoute>
            <Profile />
          </ProtectedRoute>
        }
      />
      <Route
  path="/edit-profile"
  element={
    <ProtectedRoute>
      <EditProfile />
    </ProtectedRoute>
  }
/>

      <Route
        path="/explore"
        element={
          <ProtectedRoute>
            <Explore />
          </ProtectedRoute>
        }
      />

      <Route
        path="/messages"
        element={
          <ProtectedRoute>
            <Messages />
          </ProtectedRoute>
        }
      />
      <Route
        path="/messages/:userId"
        element={
          <ProtectedRoute>
            <Messages />
          </ProtectedRoute>
        }
      />

      <Route
        path="/notifications"
        element={
          <ProtectedRoute>
            <Notifications />
          </ProtectedRoute>
        }
      />

      <Route
        path="/stories"
        element={
          <ProtectedRoute>
            <Story />
          </ProtectedRoute>
        }
      />

      <Route
        path="/create"
        element={
          <ProtectedRoute>
            <CreatePost />
          </ProtectedRoute>
        }
      />

      {/* 404 */}
      <Route path="*" element={<NotFound />} />

    </Routes>
    </div>
    </AppearanceProvider>
  );
};

export default AppRoutes;
