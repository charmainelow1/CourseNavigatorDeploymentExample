import { db } from './Firebase'
import { doc, getDoc, setDoc, updateDoc, arrayUnion, arrayRemove } from "firebase/firestore";

//create functions
export function createUser(uid, email) {
    return setDoc(doc(db, "users", uid), {
        uid,
        email,
        degreeCode: "",
        degreeTitle: "",
        cohort: "",
        degreeType: "",
        specialisationOne: "",
        specialisationTwo: "",
        savedCourses: [],
        interests: [],
    });
}


export function addSavedCourses(uid, courseCode) {
    const docRef = doc(db, "users", uid);

    return updateDoc(docRef, {
        savedCourses: arrayUnion(courseCode)
    });
}

//read functions
export async function readProfileInformation(uid) {

    const docRef = doc(db, "users", uid);

    const docSnap = await getDoc(docRef);
    if (docSnap.exists()) {
        return docSnap.data()
    } else {
    // docSnap.data() will be undefined in this case
    console.log("No such document!");
    }
}

//update functions
export function saveProfileInformation(
    uid, degreeCode, degreeTitle, cohort, degreeType, specialisationOne, specialisationTwo, roadmap
) {
    const docRef = doc(db, "users", uid);

    return updateDoc(docRef, {
        degreeCode,
        degreeTitle,
        cohort,
        degreeType,
        specialisationOne,
        specialisationTwo,
        roadmap
    });
}

export function updateProfileInformation(
    uid, degreeCode, degreeTitle, cohort, degreeType, specialisationOne, specialisationTwo, roadmap
) {
    const docRef = doc(db, "users", uid);

    return updateDoc(docRef, {
        degreeCode,
        degreeTitle,
        cohort,
        degreeType,
        specialisationOne,
        specialisationTwo,
        roadmap
    });
}

export function updateRoadmap(uid, roadmap) {
    const docRef = doc(db, "users", uid);

    return updateDoc(docRef, {
        roadmap
    });
}

export function updateChatHistory(uid, chatHistory) {
    const docRef = doc(db, "users", uid)

    return updateDoc(docRef, {
        chatHistory
    });
}

//delete functions
export function removeSavedCourses(uid, courseCode) {
    const docRef = doc(db, "users", uid);
    return updateDoc(docRef, {
        savedCourses: arrayRemove(courseCode)
    });
}