import { NavLink } from "react-router-dom";
import { signOut } from "firebase/auth";
import '../Firebase.js'
import { auth } from '../Firebase.js';
import { useNavigate, useLocation } from 'react-router-dom';
import '../css/MainLayout.css'
import { useAuthContext } from "../context/AuthContext.js";
import '../context/AuthContext.js'

function MainLayout({ children }) {
  const { isProfileComplete } = useAuthContext();
  const location = useLocation();
  const isProfilePage = location.pathname.startsWith("/profile");
  
  return (
    <div className="App">
      <NavBar />
      <div className="right-content">
        <Banner />
        {!isProfileComplete && !isProfilePage ?  
            <p className="incomplete-warning">Please complete your profile to access this page.</p> :
            <div className="MainContent">{children}</div>}
      </div>
    </div>
  );
}

function NavBar() {
    const { isProfileComplete } = useAuthContext();

    const navItems = [
        //{link: "/profile", display: "👤 Profile"},
        {link: "/roadmap", display: "🛣️ RoadMap"},
        {link: "/chat", display: "💬 Chat"},
        {link: "/explore", display: "🧭 Explore"},
    ]

    return (
        <div className="NavBar">
            <NavLink 
                to="/profile" 
                className={({isActive}) => isActive ? "active":""}><p>👤 Profile</p></NavLink>
            {navItems.map((item, index) => {
                return <NavLink 
                    key={index} to={item.link} 
                    className={({isActive}) => `${isActive ? "active":""} ${isProfileComplete ? "": "disabled"}`}
                    onClick={(e) => {if (!isProfileComplete && item.link !== "/profile") e.preventDefault();}}>
                <p>{item.display}</p></NavLink>
            })}
        </div>
    )
}

function Banner() {

    const navigate = useNavigate();

    function logOut() {
        signOut(auth).then(() => {
        // Sign-out successful.
            console.log("successfully signed out");
            navigate("/");
        }).catch((error) => {
        // An error happened.
            console.log("Error signing out:", error);
        });
    }

    return (
        <div className="Banner">
            <h1>Course Navigator</h1>
            <button className='sign-out-button' onClick={logOut}>Sign Out</button>
        </div>
    )
}

export default MainLayout