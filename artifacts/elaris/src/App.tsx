import { Switch, Route, Router as WouterRouter, Redirect } from "wouter";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { AuthProvider, useAuth } from "@/contexts/AuthContext";
import { ThemeProvider } from "@/contexts/ThemeContext";
import { ProtectedRoute } from "@/components/ProtectedRoute";
import Login from "@/pages/Login";
import Register from "@/pages/Register";
import Home from "@/pages/Home";
import Search from "@/pages/Search";
import Chat from "@/pages/Chat";
import Profile from "@/pages/Profile";
import Settings from "@/pages/Settings";
import Saved from "@/pages/Saved";
import FriendRequests from "@/pages/FriendRequests";
import About from "@/pages/About";

const LOGO = `${import.meta.env.BASE_URL}logo.png`;
const queryClient = new QueryClient();

function SplashLoader() {
  return (
    <div style={{
      display: "flex", alignItems: "center", justifyContent: "center",
      height: "100%", width: "100%", background: "#080808", flexDirection: "column", gap: 20,
    }}>
      <img
        src={LOGO}
        alt="Elaris"
        className="logo-pulse"
        style={{ width: 110, height: 110, objectFit: "contain", filter: "drop-shadow(0 8px 32px rgba(255,140,180,0.4))" }}
      />
      <span style={{
        fontFamily: "'Playfair Display', serif", fontSize: 30, fontWeight: 700,
        background: "linear-gradient(135deg, #e8c96a 0%, #c9a84c 50%, #a07830 100%)",
        WebkitBackgroundClip: "text", WebkitTextFillColor: "transparent",
      }}>
        Elaris
      </span>
      <div style={{
        width: 24, height: 24,
        border: "2px solid rgba(201,168,76,0.2)",
        borderTop: "2px solid #c9a84c",
        borderRadius: "50%",
        animation: "spin 0.9s linear infinite",
      }} />
      <style>{`@keyframes spin{to{transform:rotate(360deg)}}`}</style>
    </div>
  );
}

function AppRoutes() {
  const { user, loading } = useAuth();
  if (loading) return <SplashLoader />;

  return (
    <Switch>
      <Route path="/login">{user ? <Redirect to="/" /> : <Login />}</Route>
      <Route path="/register">{user ? <Redirect to="/" /> : <Register />}</Route>
      <Route path="/"><ProtectedRoute><Home /></ProtectedRoute></Route>
      <Route path="/search"><ProtectedRoute><Search /></ProtectedRoute></Route>
      <Route path="/chat/:chatId"><ProtectedRoute><Chat /></ProtectedRoute></Route>
      <Route path="/profile/:uid"><ProtectedRoute><Profile /></ProtectedRoute></Route>
      <Route path="/profile"><ProtectedRoute><Profile /></ProtectedRoute></Route>
      <Route path="/saved"><ProtectedRoute><Saved /></ProtectedRoute></Route>
      <Route path="/requests"><ProtectedRoute><FriendRequests /></ProtectedRoute></Route>
      <Route path="/settings"><ProtectedRoute><Settings /></ProtectedRoute></Route>
      <Route path="/about"><ProtectedRoute><About /></ProtectedRoute></Route>
      <Route><Redirect to="/" /></Route>
    </Switch>
  );
}

function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <AuthProvider>
        <ThemeProvider>
          <WouterRouter base={import.meta.env.BASE_URL.replace(/\/$/, "")}>
            <AppRoutes />
          </WouterRouter>
        </ThemeProvider>
      </AuthProvider>
    </QueryClientProvider>
  );
}

export default App;
