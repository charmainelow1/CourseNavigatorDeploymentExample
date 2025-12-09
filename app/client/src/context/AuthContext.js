import { createContext, useContext, useEffect, useState, useCallback } from "react";
import { auth } from "../Firebase";
import { onAuthStateChanged } from "firebase/auth";
import { readProfileInformation } from "../FirestoreServices";

const AuthContext = createContext();

export const useAuthContext = () => useContext(AuthContext);

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const [isProfileComplete, setIsProfileComplete] = useState(false);

  /*LISTEN FOR USER AUTH*/
  useEffect(() => {
    const authStateListener = onAuthStateChanged(auth, (user) => {
        if (user) {
          setUser(user);
          setLoading(false);
          //console.log("user logged in as", user.uid)
        } else {
          setUser(null);
          setLoading(false);
          //console.log("user signed out")
        }
    });
    return authStateListener;
  }, []);

  /*UPDATE PROFILE COMPLETION*/
  const updateProfileCompletion = useCallback(async () => {
    const profile = await readProfileInformation(user.uid);
    const isComplete = Boolean(profile.degreeCode && profile.cohort && profile.degreeType);
    setIsProfileComplete(isComplete); 
  }, [user])

  useEffect(() => {
    if (user) {
      updateProfileCompletion();
    } else setIsProfileComplete(false);
  }, [user, updateProfileCompletion]);

  return (
    <AuthContext.Provider value={{ user, loading, isProfileComplete, updateProfileCompletion }}>
      {children}
    </AuthContext.Provider>
  );
};