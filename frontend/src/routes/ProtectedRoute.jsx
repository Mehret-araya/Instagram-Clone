import { Navigate } from "react-router-dom";
import { useContext } from "react";
import { AuthContext } from "../context/AuthContextValue";
import { isValidAuthSession } from "../context/authSession";

const ProtectedRoute = ({ children }) => {
  // Check if a JWT token exists
  const token = localStorage.getItem("token");
  const { user } = useContext(AuthContext);

  // If there is no token, redirect to the login page
  if (!isValidAuthSession(token, user)) {
    return <Navigate to="/login" replace />;
  }

  // If the user is authenticated, render the protected page
  return children;
};

export default ProtectedRoute;
